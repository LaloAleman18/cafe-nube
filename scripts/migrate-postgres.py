"""Importa un snapshot PostgreSQL a un MySQL nuevo. Ejecutar sin aplicaciones escribiendo."""
import argparse
import datetime
import decimal
import os
import uuid

import psycopg
import pymysql

tables = ['accounts', 'categories', 'products', 'orders', 'order_lines']
parser = argparse.ArgumentParser()
parser.add_argument('--apply', action='store_true', help='Importar sobre el catalogo inicial de MySQL')
args = parser.parse_args()

def normalized(value):
    if isinstance(value, datetime.datetime):
        if value.tzinfo:
            value = value.astimezone(datetime.timezone.utc).replace(tzinfo=None)
        return value.isoformat(timespec='microseconds')
    if isinstance(value, (uuid.UUID, decimal.Decimal)):
        return str(value)
    if isinstance(value, bool):
        return int(value)
    return value

with psycopg.connect(os.environ['PG_DSN']) as source:
    source.execute('set transaction isolation level repeatable read read only')
    with pymysql.connect(host=os.environ['MYSQL_HOST'], port=int(os.getenv('MYSQL_PORT', '3306')),
                         user=os.environ['DB_USER'], password=os.environ['DB_PASSWORD'],
                         database=os.environ['DB_NAME'], charset='utf8mb4') as target:
        with target.cursor() as cur:
            cur.execute("SET time_zone = '+00:00'")
            for table in ['accounts', 'orders', 'order_lines']:
                cur.execute('select count(*) from ' + table)
                if cur.fetchone()[0]:
                    raise RuntimeError('El destino debe estar nuevo, sin cuentas ni pedidos.')
            snapshot = {}
            for table in tables:
                result = source.execute('select * from ' + table)
                columns = [col.name for col in result.description]
                rows = [tuple(normalized(v) for v in row) for row in result.fetchall()]
                snapshot[table] = (columns, rows)
                print(table, len(rows), 'filas fuente')
            if not args.apply:
                print('Revision completada. Usa --apply para importar al destino nuevo.')
            else:
                for table in reversed(tables):
                    cur.execute('delete from ' + table)
                for table, (columns, rows) in snapshot.items():
                    if rows:
                        cur.executemany('insert into ' + table + ' (' + ','.join(columns) + ') values ('
                                        + ','.join(['%s'] * len(columns)) + ')', rows)
                    cur.execute('select ' + ','.join(columns) + ' from ' + table)
                    actual = [tuple(normalized(v) for v in row) for row in cur.fetchall()]
                    if sorted(actual, key=repr) != sorted(rows, key=repr):
                        raise RuntimeError('Diferencia al verificar ' + table)
                target.commit()
                print('Importacion verificada fila por fila. IDs y hashes conservados.')
