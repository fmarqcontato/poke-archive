CREATE TABLE IF NOT EXISTS auth_attempts (bucket INTEGER NOT NULL, client TEXT NOT NULL, attempts INTEGER NOT NULL, PRIMARY KEY(bucket,client));
