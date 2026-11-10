const reservaService = require('../src/services/reservaService');
const laboratorioRepository = require('../src/repositories/laboratorioRepository');
const reservaRepository = require('../src/repositories/reservaRepository');

jest.mock('../src/repositories/laboratorioRepository');
jest.mock('../src/repositories/reservaRepository');

// HU8 - Cancelar una reserva.
// Reglas: solo el dueño de la reserva o un Administrador puede cancelarla; la cancelación
// no borra la reserva, solo cambia su estado a 'Cancelada' (así deja de bloquear el horario).

const JUAN = { id: 2, usuario: 'juan', rol: 'Usuario' };
const MARIA = { id: 3, usuario: 'maria', rol: 'Usuario' };
const ADMIN = { id: 1, usuario: 'admin', rol: 'Administrador' };

function reservaDe(responsable, estado = 'Activa') {
    return {
        id: 10,
        laboratorioId: 1,
        fecha: '2026-12-01',
        horaInicio: '08:00',
        horaFin: '10:00',
        estado,
        responsable,
    };
}

describe('HU8 - Cancelar una reserva', () => {
    beforeEach(() => {
        jest.resetAllMocks();
    });

    // PRUEBAS POSITIVAS

    test('P01 - El dueño cancela su propia reserva', async () => {
        reservaRepository.buscarPorId.mockResolvedValue(reservaDe('juan'));
        reservaRepository.cancelar.mockResolvedValue(reservaDe('juan', 'Cancelada'));

        const resultado = await reservaService.cancelar(10, JUAN);

        expect(resultado.exito).toBe(true);
        expect(resultado.mensaje).toBe('Reserva cancelada correctamente.');
        expect(resultado.reserva.estado).toBe('Cancelada');
        expect(reservaRepository.cancelar).toHaveBeenCalledWith(10);
    });

    test('P02 - El administrador cancela la reserva de otro usuario', async () => {
        reservaRepository.buscarPorId.mockResolvedValue(reservaDe('juan'));
        reservaRepository.cancelar.mockResolvedValue(reservaDe('juan', 'Cancelada'));

        const resultado = await reservaService.cancelar(10, ADMIN);

        expect(resultado.exito).toBe(true);
        expect(resultado.reserva.estado).toBe('Cancelada');
        expect(reservaRepository.cancelar).toHaveBeenCalledWith(10);
    });

    test('P03 - Acepta el id recibido como texto (parámetro de la URL)', async () => {
        reservaRepository.buscarPorId.mockResolvedValue(reservaDe('juan'));
        reservaRepository.cancelar.mockResolvedValue(reservaDe('juan', 'Cancelada'));

        const resultado = await reservaService.cancelar('10', JUAN);

        expect(resultado.exito).toBe(true);
        expect(reservaRepository.buscarPorId).toHaveBeenCalledWith(10);
    });

    // PRUEBAS NEGATIVAS

    test('N01 - Un usuario no puede cancelar la reserva de otro usuario (autorización)', async () => {
        reservaRepository.buscarPorId.mockResolvedValue(reservaDe('juan'));

        const resultado = await reservaService.cancelar(10, MARIA);

        expect(resultado.exito).toBe(false);
        expect(resultado.tipo).toBe('NO_AUTORIZADO');
        expect(resultado.mensaje).toBe('No tiene permiso para cancelar esta reserva.');
        expect(reservaRepository.cancelar).not.toHaveBeenCalled();
    });

    test('N02 - Rechaza una reserva inexistente', async () => {
        reservaRepository.buscarPorId.mockResolvedValue(undefined);

        const resultado = await reservaService.cancelar(999, JUAN);

        expect(resultado.exito).toBe(false);
        expect(resultado.tipo).toBe('NO_ENCONTRADO');
        expect(resultado.mensaje).toBe('Reserva no encontrada.');
        expect(reservaRepository.cancelar).not.toHaveBeenCalled();
    });

    test('N03 - Rechaza una reserva que ya estaba cancelada', async () => {
        reservaRepository.buscarPorId.mockResolvedValue(reservaDe('juan', 'Cancelada'));

        const resultado = await reservaService.cancelar(10, JUAN);

        expect(resultado.exito).toBe(false);
        expect(resultado.tipo).toBe('YA_CANCELADA');
        expect(resultado.mensaje).toBe('La reserva ya está cancelada.');
        expect(reservaRepository.cancelar).not.toHaveBeenCalled();
    });

    test('N04 - Rechaza la cancelación sin usuario autenticado', async () => {
        const resultado = await reservaService.cancelar(10, undefined);

        expect(resultado.exito).toBe(false);
        expect(resultado.tipo).toBe('NO_AUTENTICADO');
        expect(reservaRepository.buscarPorId).not.toHaveBeenCalled();
        expect(reservaRepository.cancelar).not.toHaveBeenCalled();
    });

    test.each(['abc', '0', '-3', '1.5', undefined])(
        'N05 - Rechaza un identificador de reserva inválido (%s)',
        async (id) => {
            const resultado = await reservaService.cancelar(id, JUAN);

            expect(resultado.exito).toBe(false);
            expect(resultado.tipo).toBe('VALIDACION');
            expect(reservaRepository.buscarPorId).not.toHaveBeenCalled();
        }
    );

    // PRUEBAS DE EXCEPCIÓN

    test('E01 - Propaga el error si falla la base de datos al cancelar', async () => {
        reservaRepository.buscarPorId.mockResolvedValue(reservaDe('juan'));
        reservaRepository.cancelar.mockRejectedValue(new Error('SQL Server no disponible'));

        await expect(reservaService.cancelar(10, JUAN)).rejects.toThrow('SQL Server no disponible');
    });

    // No se cancelan reservas de laboratorios: el servicio no debe tocar el repositorio de laboratorios.
    test('N06 - La cancelación no consulta ni modifica laboratorios', async () => {
        reservaRepository.buscarPorId.mockResolvedValue(reservaDe('juan'));
        reservaRepository.cancelar.mockResolvedValue(reservaDe('juan', 'Cancelada'));

        await reservaService.cancelar(10, JUAN);

        expect(laboratorioRepository.buscarPorId).not.toHaveBeenCalled();
    });
});