import { readFileSync } from 'fs';
import { join } from 'path';
import { Client } from 'pg';

const integration = process.env.FINANCIAL_DB_TEST === '1' ? describe : describe.skip;

integration('instantánea de precios de citas en PostgreSQL', () => {
  it('conserva el precio original y deja desconocidas las citas previas', async () => {
    const client = new Client({ connectionString: process.env.DATABASE_URL });
    await client.connect();
    try {
      await client.query('BEGIN');
      await client.query('CREATE SCHEMA financial_snapshot_test');
      await client.query('SET LOCAL search_path TO financial_snapshot_test');
      await client.query(`CREATE TABLE services (id int PRIMARY KEY, clinic_id int NOT NULL, price numeric(10,2), currency varchar(3), deleted_at timestamptz)`);
      await client.query(`CREATE TABLE appointments (id int PRIMARY KEY, clinic_id int NOT NULL, service_id int NOT NULL)`);
      await client.query(`INSERT INTO services VALUES (1, 1, 100, 'USD', NULL)`);
      await client.query(`INSERT INTO appointments VALUES (1, 1, 1)`);
      const migration = readFileSync(join(__dirname, 'migrations/020_appointment_price_snapshot.sql'), 'utf8');
      await client.query(migration);
      await client.query(`INSERT INTO appointments (id, clinic_id, service_id) VALUES (2, 1, 1)`);
      await client.query(`UPDATE services SET price = 250, currency = 'VES' WHERE id = 1`);
      await client.query(`INSERT INTO appointments (id, clinic_id, service_id) VALUES (3, 1, 1)`);
      const { rows } = await client.query('SELECT quoted_service_price, quoted_service_currency FROM appointments ORDER BY id');
      expect(rows).toEqual([
        { quoted_service_price: null, quoted_service_currency: null },
        { quoted_service_price: '100.00', quoted_service_currency: 'USD' },
        { quoted_service_price: '250.00', quoted_service_currency: 'VES' },
      ]);
      await expect(client.query('INSERT INTO appointments (id, clinic_id, service_id) VALUES (4, 2, 1)')).rejects.toThrow();
    } finally {
      await client.query('ROLLBACK');
      await client.end();
    }
  });
});
