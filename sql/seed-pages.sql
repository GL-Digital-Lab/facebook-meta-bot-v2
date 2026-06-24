-- Pre-connexion des pages JOF : identite (nom, URL, ID Facebook) pre-remplie.
-- Les IDs viennent du MCP Meta (pages vanity) et des URL fournies par l'utilisateur
-- (pages profile.php). enabled=FALSE : chaque page reste inactive tant que son
-- Page Access Token n'a pas ete saisi dans le board de configuration.
-- Aucun token n'est stocke ici (secret cote utilisateur uniquement).

INSERT INTO pages (id, slug, name, fb_url, fb_page_id, enabled) VALUES
  (gen_random_uuid(), 'bordeaux', 'Bordeaux Japan Otaku Festival', 'https://www.facebook.com/bordeaux.japanotakufestival', '1040738735799993', FALSE),
  (gen_random_uuid(), 'metz',     'Metz Japan Otaku Festival',     'https://www.facebook.com/MetzJOF',                       '279552005250062',  FALSE),
  (gen_random_uuid(), 'metz-2',   'Metz JOF 2',                    'https://www.facebook.com/profile.php?id=61590477843978','61590477843978',   FALSE),
  (gen_random_uuid(), 'evreux',   'Evreux Japan Otaku Festival',   'https://www.facebook.com/evreux.jofest',                 '190287184161196',  FALSE),
  (gen_random_uuid(), 'evreux-2', 'Evreux JOF 2',                  'https://www.facebook.com/profile.php?id=61578042907754','61578042907754',   FALSE),
  (gen_random_uuid(), 'nevers',   'Nevers Japan Otaku Festival',   'https://www.facebook.com/nevers.japanotakufestival',     '1073041965903660', FALSE)
ON CONFLICT (slug) DO NOTHING;
