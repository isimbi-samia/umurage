-- Umurage Hub: the places and AI guide records that were written for the Supabase version (optional).
-- Import this after umurage.sql if you want them. Nothing here shows on the site by itself:
--   places wait on the Review page until an administrator has checked their facts, spot and source;
--   guide records stay unused until you change verification_status to 'verified' in the cultural_knowledge table.
-- Claims that need checking most: dates, numbers, and the exact coordinates.
SET NAMES utf8mb4;

INSERT INTO cultural_places (id, name, category, description, historical_context, latitude, longitude, province, district, sector) VALUES
('5b7a1c10-0001-4a00-8a00-000000000001', 'King''s Palace Museum, Nyanza', 'museum', 'The royal residence of King Mutara III Rudahigwa, with a reconstruction of a traditional royal palace and Inyambo cattle.', 'Nyanza was the seat of the royal court before the middle of the 20th century.', -2.3524, 29.7508, 'Southern', 'Nyanza', 'Busasamana'),
('5b7a1c10-0002-4a00-8a00-000000000002', 'Ethnographic Museum, Huye', 'museum', 'A large collection on farming, weaving, pottery, woodwork and dress in Rwanda.', 'Opened in 1989 as the National Museum of Rwanda.', -2.5967, 29.7397, 'Southern', 'Huye', 'Ngoma'),
('5b7a1c10-0003-4a00-8a00-000000000003', 'National Liberation Park Museum, Mulindi', 'historical_site', 'The former headquarters of the Rwandan Patriotic Front during the struggle of 1990 to 1994.', NULL, -1.4782, 30.0125, 'Northern', 'Gicumbi', 'Kaniga'),
('5b7a1c10-0004-4a00-8a00-000000000004', 'Rwanda Art Museum, Kanombe', 'museum', 'Contemporary Rwandan painting and sculpture, in the former presidential residence.', 'Became the Rwanda Art Museum in 2018.', -1.9647, 30.1583, 'Kigali', 'Kicukiro', 'Kanombe'),
('5b7a1c10-0005-4a00-8a00-000000000005', 'Musanze Caves and Buhanga Eco-Park', 'cultural_landscape', 'Volcanic caves, and a forest that oral history links to the coronation of kings.', NULL, -1.4989, 29.6331, 'Northern', 'Musanze', 'Muhoza')
ON DUPLICATE KEY UPDATE id = VALUES(id);

INSERT INTO cultural_place_sources (id, place_id, source_title, notes) VALUES
('5b7a1c10-1001-4a00-8a00-000000000001', '5b7a1c10-0001-4a00-8a00-000000000001', 'Institute of National Museums of Rwanda', 'Named in the first version, without a link. Please check.'),
('5b7a1c10-1002-4a00-8a00-000000000002', '5b7a1c10-0002-4a00-8a00-000000000002', 'Rwanda Cultural Heritage Academy', 'Named in the first version, without a link. Please check.'),
('5b7a1c10-1003-4a00-8a00-000000000003', '5b7a1c10-0003-4a00-8a00-000000000003', 'National Museums of Rwanda', 'Named in the first version, without a link. Please check.'),
('5b7a1c10-1004-4a00-8a00-000000000004', '5b7a1c10-0004-4a00-8a00-000000000004', 'Rwanda Art Museum', 'Named in the first version, without a link. Please check.'),
('5b7a1c10-1005-4a00-8a00-000000000005', '5b7a1c10-0005-4a00-8a00-000000000005', 'Rwanda Development Board', 'Named in the first version, without a link. Please check.')
ON DUPLICATE KEY UPDATE id = VALUES(id);

INSERT INTO cultural_knowledge (id, title, category, language, topic, content, source_name) VALUES
('5b7a1c10-2001-4a00-8a00-000000000001', 'Umuganura, the harvest festival', 'Traditions', 'en', 'umuganura', 'Umuganura is a celebration of thanks for the harvest. It was led by the king and the elders, with sorghum at its centre. Today it is a national holiday on the first Friday of August.', 'Rwanda Cultural Heritage Academy'),
('5b7a1c10-2002-4a00-8a00-000000000002', 'Inyambo, the royal cattle', 'Heritage', 'en', 'inyambo', 'Inyambo are long-horned cattle that were kept for the royal court and trained to walk gracefully in ceremonies. They stand for wealth, beauty and dignity.', 'Institute of National Museums of Rwanda'),
('5b7a1c10-2003-4a00-8a00-000000000003', 'Intore, the dance of the chosen ones', 'Arts', 'en', 'intore', 'Intore dancers came from the young men trained at the royal court in fighting, poetry and good conduct. They wear a headdress of long grass, carry a spear and a shield, and leap to the drums.', 'Rwanda Cultural Heritage Academy'),
('5b7a1c10-2004-4a00-8a00-000000000004', 'Imigongo, the art of raised patterns', 'Arts', 'en', 'imigongo', 'Imigongo comes from Gisaka in the east, where tradition links it to Prince Kakira. Cow dung mixed with ash is shaped into raised patterns and coloured with natural black, white and red.', 'Rwanda Cultural Heritage Academy')
ON DUPLICATE KEY UPDATE id = VALUES(id);
