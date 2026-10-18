-- QualityLab - Esquema de base de datos para HU2 y HU3
-- Ejecutar este script una sola vez en la base de datos (ej. QualityLabDB) antes de correr el backend.

IF NOT EXISTS (SELECT * FROM sys.databases WHERE name = 'QualityLabDB')
BEGIN
    CREATE DATABASE QualityLabDB;
END
GO

USE QualityLabDB;
GO

IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'Laboratorios')
BEGIN
    CREATE TABLE Laboratorios (
        Id INT IDENTITY(1,1) PRIMARY KEY,
        Nombre NVARCHAR(100) NOT NULL,
        Ubicacion NVARCHAR(150) NOT NULL,
        Capacidad INT NOT NULL,
        Estado NVARCHAR(30) NOT NULL CHECK (Estado IN ('Habilitado', 'Fuera de servicio'))
    );
END
GO

IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'Reservas')
BEGIN
    CREATE TABLE Reservas (
        Id INT IDENTITY(1,1) PRIMARY KEY,
        LaboratorioId INT NOT NULL FOREIGN KEY REFERENCES Laboratorios(Id),
        Fecha DATE NOT NULL,
        HoraInicio TIME NOT NULL,
        HoraFin TIME NOT NULL,
        Estado NVARCHAR(20) NOT NULL CHECK (Estado IN ('Activa', 'Cancelada')),
        Responsable NVARCHAR(50) NULL
    );
END
GO

-- HU4: bases creadas antes de este sprint no tienen la columna Responsable.
IF COL_LENGTH('Reservas', 'Responsable') IS NULL
BEGIN
    ALTER TABLE Reservas ADD Responsable NVARCHAR(50) NULL;
END
GO

-- Datos semilla (los mismos que se usaban en memoria, ahora persistidos en SQL Server).
-- Ajusten nombres, ubicaciones y capacidades a los laboratorios reales de la UTN si aplica.

IF NOT EXISTS (SELECT * FROM Laboratorios)
BEGIN
    INSERT INTO Laboratorios (Nombre, Ubicacion, Capacidad, Estado) VALUES
        ('Laboratorio de Redes', 'Edificio A, piso 1', 20, 'Habilitado'),
        ('Laboratorio de Software', 'Edificio A, piso 2', 25, 'Habilitado'),
        ('Laboratorio de Hardware', 'Edificio B, piso 1', 15, 'Fuera de servicio');
END
GO

IF NOT EXISTS (SELECT * FROM Reservas)
BEGIN
    INSERT INTO Reservas (LaboratorioId, Fecha, HoraInicio, HoraFin, Estado) VALUES
        (1, '2026-10-01', '08:00', '10:00', 'Activa'),
        (1, '2026-10-01', '10:00', '12:00', 'Cancelada');
END
GO