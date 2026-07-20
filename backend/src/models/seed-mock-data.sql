USE AdaTiffany;
GO

MERGE dbo.TCNMTfyPdt AS T
USING (
  SELECT
    N'TFY-RING-001' AS FTPdtCode,
    N'Tiffany Classic Ring' AS FTPdtName,
    CONCAT(NCHAR(0x0E41), NCHAR(0x0E2B), NCHAR(0x0E27), NCHAR(0x0E19), N' Tiffany Classic') AS FTPdtNameOth,
    N'Classic Ring' AS FTPdtModel,
    N'18K white gold' AS FTPdtMaterial,
    N'White Gold' AS FTPdtColor,
    CAST(42900 AS DECIMAL(18, 2)) AS FCPdtSalePrice
  UNION ALL SELECT
    N'TFY-NECK-001',
    N'Tiffany Heart Pendant',
    CONCAT(NCHAR(0x0E2A), NCHAR(0x0E23), NCHAR(0x0E49), NCHAR(0x0E2D), NCHAR(0x0E22), N' Tiffany Heart Pendant'),
    N'Heart Pendant',
    N'Sterling silver',
    N'Silver',
    CAST(18500 AS DECIMAL(18, 2))
  UNION ALL SELECT
    N'TFY-BRACE-001',
    N'Tiffany Blue Bracelet',
    CONCAT(NCHAR(0x0E01), NCHAR(0x0E33), NCHAR(0x0E44), NCHAR(0x0E25), N' Tiffany Blue Bracelet'),
    N'Blue Bracelet',
    N'Sterling silver with blue enamel accent',
    N'Tiffany Blue',
    CAST(22900 AS DECIMAL(18, 2))
  UNION ALL SELECT
    N'TFY-EARR-001',
    N'Tiffany Pearl Stud Earrings',
    CONCAT(NCHAR(0x0E15), NCHAR(0x0E38), NCHAR(0x0E49), NCHAR(0x0E21), NCHAR(0x0E2B), NCHAR(0x0E39), N' Tiffany Pearl Stud'),
    N'Pearl Stud Earrings',
    N'Sterling silver with freshwater pearl',
    N'Pearl White',
    CAST(15900 AS DECIMAL(18, 2))
  UNION ALL SELECT
    N'TFY-EARR-002',
    N'Tiffany Diamond Accent Earrings',
    CONCAT(NCHAR(0x0E15), NCHAR(0x0E38), NCHAR(0x0E49), NCHAR(0x0E21), NCHAR(0x0E2B), NCHAR(0x0E39), N' Tiffany Diamond Accent'),
    N'Diamond Accent Earrings',
    N'18K rose gold with diamond accent',
    N'Rose Gold',
    CAST(52900 AS DECIMAL(18, 2))
  UNION ALL SELECT
    N'TFY-RING-002',
    N'Tiffany Solitaire Promise Ring',
    CONCAT(NCHAR(0x0E41), NCHAR(0x0E2B), NCHAR(0x0E27), NCHAR(0x0E19), N' Tiffany Solitaire Promise'),
    N'Solitaire Promise Ring',
    N'18K rose gold',
    N'Rose Gold',
    CAST(68900 AS DECIMAL(18, 2))
  UNION ALL SELECT
    N'TFY-RING-003',
    N'Tiffany Stackable Band',
    CONCAT(NCHAR(0x0E41), NCHAR(0x0E2B), NCHAR(0x0E27), NCHAR(0x0E19), N' Tiffany Stackable Band'),
    N'Stackable Band',
    N'Sterling silver',
    N'Silver',
    CAST(12900 AS DECIMAL(18, 2))
  UNION ALL SELECT
    N'TFY-NECK-002',
    N'Tiffany Infinity Necklace',
    CONCAT(NCHAR(0x0E2A), NCHAR(0x0E23), NCHAR(0x0E49), NCHAR(0x0E2D), NCHAR(0x0E22), N' Tiffany Infinity'),
    N'Infinity Necklace',
    N'18K yellow gold',
    N'Yellow Gold',
    CAST(45900 AS DECIMAL(18, 2))
  UNION ALL SELECT
    N'TFY-NECK-003',
    N'Tiffany Blue Drop Pendant',
    CONCAT(NCHAR(0x0E08), NCHAR(0x0E35), NCHAR(0x0E49), N' Tiffany Blue Drop'),
    N'Blue Drop Pendant',
    N'Sterling silver with blue enamel',
    N'Tiffany Blue',
    CAST(24900 AS DECIMAL(18, 2))
  UNION ALL SELECT
    N'TFY-BRACE-002',
    N'Tiffany Tennis Bracelet',
    CONCAT(NCHAR(0x0E01), NCHAR(0x0E33), NCHAR(0x0E44), NCHAR(0x0E25), N' Tiffany Tennis'),
    N'Tennis Bracelet',
    N'18K white gold with diamond accent',
    N'White Gold',
    CAST(88900 AS DECIMAL(18, 2))
  UNION ALL SELECT
    N'TFY-BRACE-003',
    N'Tiffany Minimal Chain Bracelet',
    CONCAT(NCHAR(0x0E01), NCHAR(0x0E33), NCHAR(0x0E44), NCHAR(0x0E25), N' Tiffany Minimal Chain'),
    N'Minimal Chain Bracelet',
    N'Sterling silver',
    N'Silver',
    CAST(9900 AS DECIMAL(18, 2))
  UNION ALL SELECT
    N'TFY-ACC-001',
    N'Tiffany Blue Jewelry Box',
    CONCAT(NCHAR(0x0E01), NCHAR(0x0E25), NCHAR(0x0E48), NCHAR(0x0E2D), NCHAR(0x0E07), N' Tiffany Blue Jewelry Box'),
    N'Jewelry Box',
    N'Velvet lined box',
    N'Tiffany Blue',
    CAST(6900 AS DECIMAL(18, 2))
) AS S
ON T.FTPdtCode = S.FTPdtCode
WHEN MATCHED THEN
  UPDATE SET
    T.FTPdtName = S.FTPdtName,
    T.FTPdtNameOth = S.FTPdtNameOth,
    T.FTPdtModel = S.FTPdtModel,
    T.FTPdtMaterial = S.FTPdtMaterial,
    T.FTPdtColor = S.FTPdtColor,
    T.FCPdtSalePrice = S.FCPdtSalePrice,
    T.FTPdtStaActive = '1',
    T.FTLastUpdBy = N'SEED',
    T.FDLastUpdOn = SYSUTCDATETIME()
WHEN NOT MATCHED THEN
  INSERT (
    FTPdtCode,
    FTPdtName,
    FTPdtNameOth,
    FTPdtModel,
    FTPdtMaterial,
    FTPdtColor,
    FCPdtSalePrice,
    FTPdtStaActive,
    FTCreateBy
  )
  VALUES (
    S.FTPdtCode,
    S.FTPdtName,
    S.FTPdtNameOth,
    S.FTPdtModel,
    S.FTPdtMaterial,
    S.FTPdtColor,
    S.FCPdtSalePrice,
    '1',
    N'SEED'
  );
GO
