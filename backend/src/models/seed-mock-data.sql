USE AdaTiffany;
GO

MERGE dbo.TCNMTfyPdt AS T
USING (
  SELECT * FROM (VALUES
    (N'TFY-RING-001', N'Tiffany Classic Ring', N'แหวน Tiffany Classic', N'Classic Ring', N'ring', N'classic daily premium', N'anniversary wedding self gift', N'18K white gold', N'White Gold', 42900, 8),
    (N'TFY-RING-002', N'Tiffany Solitaire Promise Ring', N'แหวน Tiffany Solitaire Promise', N'Solitaire Promise Ring', N'ring', N'romantic premium proposal', N'anniversary proposal wedding girlfriend', N'18K rose gold', N'Rose Gold', 68900, 5),
    (N'TFY-RING-003', N'Tiffany Stackable Band', N'แหวน Tiffany Stackable Band', N'Stackable Band', N'ring', N'minimal daily stackable', N'birthday graduation self gift', N'Sterling silver', N'Silver', 12900, 18),
    (N'TFY-RING-004', N'Tiffany Knot Ring', N'แหวน Tiffany Knot', N'Knot Ring', N'ring', N'modern signature romantic', N'anniversary girlfriend birthday', N'18K yellow gold', N'Yellow Gold', 55900, 7),
    (N'TFY-RING-005', N'Tiffany Blue Enamel Band', N'แหวน Tiffany Blue Enamel Band', N'Blue Enamel Band', N'ring', N'signature playful daily', N'graduation friend birthday', N'Sterling silver with blue enamel', N'Tiffany Blue', 17900, 11),
    (N'TFY-RING-006', N'Tiffany Diamond Half Band', N'แหวน Tiffany Diamond Half Band', N'Diamond Half Band', N'ring', N'luxury premium diamond', N'anniversary wedding proposal', N'18K white gold with diamond accent', N'White Gold', 84900, 4),

    (N'TFY-NECK-001', N'Tiffany Heart Pendant', N'สร้อย Tiffany Heart Pendant', N'Heart Pendant', N'necklace', N'romantic signature accessible', N'girlfriend anniversary valentine birthday', N'Sterling silver', N'Silver', 18500, 16),
    (N'TFY-NECK-002', N'Tiffany Infinity Necklace', N'สร้อย Tiffany Infinity', N'Infinity Necklace', N'necklace', N'romantic elegant premium', N'anniversary girlfriend wedding', N'18K yellow gold', N'Yellow Gold', 45900, 9),
    (N'TFY-NECK-003', N'Tiffany Blue Drop Pendant', N'จี้ Tiffany Blue Drop', N'Blue Drop Pendant', N'necklace', N'signature minimal tiffany-blue', N'graduation friend birthday girlfriend', N'Sterling silver with blue enamel', N'Tiffany Blue', 24900, 12),
    (N'TFY-NECK-004', N'Tiffany Minimal Chain', N'สร้อย Tiffany Minimal Chain', N'Minimal Chain', N'necklace', N'minimal daily accessible', N'self gift friend graduation', N'Sterling silver', N'Silver', 9900, 24),
    (N'TFY-NECK-005', N'Tiffany Pearl Pendant', N'สร้อย Tiffany Pearl Pendant', N'Pearl Pendant', N'necklace', N'elegant feminine classic', N'mother birthday wedding gift', N'Sterling silver with freshwater pearl', N'Pearl White', 21900, 10),
    (N'TFY-NECK-006', N'Tiffany Diamond Smile Pendant', N'สร้อย Tiffany Diamond Smile Pendant', N'Diamond Smile Pendant', N'necklace', N'luxury diamond elegant', N'anniversary proposal girlfriend', N'18K rose gold with diamond accent', N'Rose Gold', 72900, 3),

    (N'TFY-BRACE-001', N'Tiffany Blue Bracelet', N'กำไล Tiffany Blue Bracelet', N'Blue Bracelet', N'bracelet', N'signature playful tiffany-blue', N'friend graduation birthday girlfriend', N'Sterling silver with blue enamel accent', N'Tiffany Blue', 22900, 14),
    (N'TFY-BRACE-002', N'Tiffany Tennis Bracelet', N'กำไล Tiffany Tennis Bracelet', N'Tennis Bracelet', N'bracelet', N'luxury diamond premium', N'wedding anniversary premium gift', N'18K white gold with diamond accent', N'White Gold', 88900, 3),
    (N'TFY-BRACE-003', N'Tiffany Minimal Chain Bracelet', N'กำไล Tiffany Minimal Chain', N'Minimal Chain Bracelet', N'bracelet', N'minimal daily accessible', N'self gift friend graduation', N'Sterling silver', N'Silver', 9900, 20),
    (N'TFY-BRACE-004', N'Tiffany Knot Bracelet', N'กำไล Tiffany Knot Bracelet', N'Knot Bracelet', N'bracelet', N'modern signature romantic', N'anniversary girlfriend birthday', N'18K rose gold', N'Rose Gold', 56900, 6),
    (N'TFY-BRACE-005', N'Tiffany Bead Bracelet', N'กำไล Tiffany Bead Bracelet', N'Bead Bracelet', N'bracelet', N'casual daily minimal', N'friend self gift graduation', N'Sterling silver', N'Silver', 14500, 17),
    (N'TFY-BRACE-006', N'Tiffany Mother of Pearl Bracelet', N'กำไล Tiffany Mother of Pearl', N'Mother of Pearl Bracelet', N'bracelet', N'elegant classic feminine', N'mother birthday wedding gift', N'Sterling silver with mother of pearl', N'Pearl White', 32900, 8),

    (N'TFY-EARR-001', N'Tiffany Pearl Stud Earrings', N'ต่างหู Tiffany Pearl Stud', N'Pearl Stud Earrings', N'earrings', N'elegant classic feminine', N'mother birthday wedding gift', N'Sterling silver with freshwater pearl', N'Pearl White', 15900, 15),
    (N'TFY-EARR-002', N'Tiffany Diamond Accent Earrings', N'ต่างหู Tiffany Diamond Accent', N'Diamond Accent Earrings', N'earrings', N'luxury diamond romantic', N'anniversary girlfriend wedding', N'18K rose gold with diamond accent', N'Rose Gold', 52900, 5),
    (N'TFY-EARR-003', N'Tiffany Blue Mini Hoops', N'ต่างหู Tiffany Blue Mini Hoops', N'Blue Mini Hoops', N'earrings', N'signature modern daily', N'friend graduation birthday', N'Sterling silver with blue enamel', N'Tiffany Blue', 19900, 13),
    (N'TFY-EARR-004', N'Tiffany Minimal Studs', N'ต่างหู Tiffany Minimal Studs', N'Minimal Studs', N'earrings', N'minimal daily accessible', N'self gift friend birthday', N'Sterling silver', N'Silver', 8900, 26),
    (N'TFY-EARR-005', N'Tiffany Gold Hoop Earrings', N'ต่างหู Tiffany Gold Hoop', N'Gold Hoop Earrings', N'earrings', N'elegant daily premium', N'birthday girlfriend self gift', N'18K yellow gold', N'Yellow Gold', 38900, 7),

    (N'TFY-ACC-001', N'Tiffany Blue Jewelry Box', N'กล่อง Tiffany Blue Jewelry Box', N'Jewelry Box', N'accessory', N'signature packaging gift', N'gift storage add-on', N'Velvet lined box', N'Tiffany Blue', 6900, 30),
    (N'TFY-ACC-002', N'Tiffany Care Kit', N'ชุดดูแลเครื่องประดับ Tiffany', N'Jewelry Care Kit', N'accessory', N'care service add-on', N'after-sale care gift', N'Cleaning cloth and care solution', N'White', 2900, 40),
    (N'TFY-ACC-003', N'Tiffany Travel Jewelry Case', N'กล่องเดินทาง Tiffany Travel Jewelry Case', N'Travel Jewelry Case', N'accessory', N'travel practical gift', N'travel storage self gift', N'Leatherette and velvet lining', N'Tiffany Blue', 7900, 22),

    (N'TFY-LUX-001', N'Tiffany Diamond Eternity Ring', N'แหวน Tiffany Diamond Eternity', N'Diamond Eternity Ring', N'ring', N'luxury diamond premium', N'wedding anniversary proposal', N'Platinum with diamond accent', N'Platinum', 149000, 2),
    (N'TFY-LUX-002', N'Tiffany Signature Diamond Necklace', N'สร้อย Tiffany Signature Diamond', N'Signature Diamond Necklace', N'necklace', N'luxury diamond signature', N'anniversary wedding premium gift', N'18K white gold with diamond accent', N'White Gold', 128000, 2),
    (N'TFY-LUX-003', N'Tiffany Pearl Diamond Earrings', N'ต่างหู Tiffany Pearl Diamond', N'Pearl Diamond Earrings', N'earrings', N'luxury elegant pearl diamond', N'wedding mother anniversary', N'18K yellow gold with pearl and diamond accent', N'Yellow Gold', 96000, 3),
    (N'TFY-LUX-004', N'Tiffany High Jewelry Bracelet', N'กำไล Tiffany High Jewelry', N'High Jewelry Bracelet', N'bracelet', N'luxury premium statement', N'wedding anniversary premium gift', N'Platinum with diamond accent', N'Platinum', 185000, 1)
  ) AS V(
    FTPdtCode,
    FTPdtName,
    FTPdtNameOth,
    FTPdtModel,
    FTPdtCate,
    FTPdtStyle,
    FTPdtOccasion,
    FTPdtMaterial,
    FTPdtColor,
    FCPdtSalePrice,
    FNPdtStkQty
  )
) AS S
ON T.FTPdtCode = S.FTPdtCode
WHEN MATCHED THEN
  UPDATE SET
    T.FTPdtName = S.FTPdtName,
    T.FTPdtNameOth = S.FTPdtNameOth,
    T.FTPdtModel = S.FTPdtModel,
    T.FTPdtCate = S.FTPdtCate,
    T.FTPdtStyle = S.FTPdtStyle,
    T.FTPdtOccasion = S.FTPdtOccasion,
    T.FTPdtMaterial = S.FTPdtMaterial,
    T.FTPdtColor = S.FTPdtColor,
    T.FCPdtSalePrice = CAST(S.FCPdtSalePrice AS DECIMAL(18, 2)),
    T.FNPdtStkQty = S.FNPdtStkQty,
    T.FTPdtStaActive = '1',
    T.FTLastUpdBy = N'SEED',
    T.FDLastUpdOn = SYSUTCDATETIME()
WHEN NOT MATCHED THEN
  INSERT (
    FTPdtCode,
    FTPdtName,
    FTPdtNameOth,
    FTPdtModel,
    FTPdtCate,
    FTPdtStyle,
    FTPdtOccasion,
    FTPdtMaterial,
    FTPdtColor,
    FCPdtSalePrice,
    FNPdtStkQty,
    FTPdtStaActive,
    FTCreateBy
  )
  VALUES (
    S.FTPdtCode,
    S.FTPdtName,
    S.FTPdtNameOth,
    S.FTPdtModel,
    S.FTPdtCate,
    S.FTPdtStyle,
    S.FTPdtOccasion,
    S.FTPdtMaterial,
    S.FTPdtColor,
    CAST(S.FCPdtSalePrice AS DECIMAL(18, 2)),
    S.FNPdtStkQty,
    '1',
    N'SEED'
  );
GO
