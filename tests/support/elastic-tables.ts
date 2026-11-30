/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

/**
 * The statement that creates a table of elastic schemas, as the migration of the PHP creates it
 * (`Elastic/Migrations/M000000000000CreateElasticSchemas.php`). The suite has one under a name of its own: the test
 * base holds the table of the applications, which the suite leaves alone.
 */
export function schemasTable(table: string): string {
    return `CREATE TABLE ${table} ([[id]] BIGINT PRIMARY KEY AUTO_INCREMENT, [[name]] VARCHAR(255) NOT NULL UNIQUE, [[schema]] TEXT, [[view]] VARCHAR(255), [[dateCreate]] DATETIME NOT NULL, [[dateUpdate]] DATETIME)`;
}

/**
 * The statement that creates the table of the elastic test models, as the Cests of the PHP create it
 * (`tests/Support/Elastic/DatabaseCestTrait.php`).
 */
export function modelsTable(table: string): string {
    return `CREATE TABLE ${table} ([[id]] INT PRIMARY KEY AUTO_INCREMENT, [[title]] VARCHAR(255) NOT NULL, [[elasticSchemaId]] BIGINT, [[_extras]] TEXT)`;
}

/**
 * The statement that creates a table of the integration test models — articles, products, tags — as the migrations
 * of the Cests create them: a name column, a schema column that follows the table of the schemas, a JSON column in
 * a `TEXT`.
 *
 * @param columns the names of the name column, of the schema column and of the JSON column
 */
export function integrationTable(table: string, schemas: string, columns: [name: string, schema: string, json: string]): string {
    const [name, schema, json] = columns;
    const constraint = `fk-${table.replace(/[{}%]/g, '')}-${schema}`;

    return `CREATE TABLE ${table} ([[id]] BIGINT PRIMARY KEY AUTO_INCREMENT, [[${name}]] VARCHAR(255) NOT NULL, [[${schema}]] BIGINT, [[${json}]] TEXT, CONSTRAINT [[${constraint}]] FOREIGN KEY ([[${schema}]]) REFERENCES ${schemas}([[id]]) ON DELETE SET NULL ON UPDATE CASCADE)`;
}
