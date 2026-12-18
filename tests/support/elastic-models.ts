/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { AbstractElasticActiveRecord, AbstractElasticQuery, type IModelSource } from '@blackcube/nodejs-active-record';

/**
 * The properties of a model that TypeScript does not know: its elastic properties, read and written by their name.
 */
export function properties(model: object): Record<string, unknown> {
    return model as Record<string, unknown>;
}

/**
 * Test query of the elastic test models.
 */
export class TestModelQuery<TModel extends AbstractElasticActiveRecord = AbstractElasticActiveRecord> extends AbstractElasticQuery<TModel> {
}

/**
 * Test model with elastic properties, as the one of the Cests of the PHP (`tests/Support/Elastic/TestModel.php`).
 */
export class TestModel extends AbstractElasticActiveRecord {
    static table = '{{%testModels}}';

    protected id?: number;

    protected title = '';

    static override query<TModel extends AbstractElasticActiveRecord>(this: new () => TModel, modelClass: IModelSource<TModel> | null = null): TestModelQuery<TModel> {
        return new TestModelQuery<TModel>(modelClass ?? this);
    }

    getId(): number | null {
        return this.id ?? null;
    }

    setTitle(title: string): void {
        this.title = title;
    }

    override tableName(): string {
        return (this.constructor as typeof TestModel).table;
    }
}

/**
 * Article model, with a JSON column of its own name: `_data`.
 */
export class Article extends AbstractElasticActiveRecord {
    static table = '{{%articles}}';

    protected id?: number;

    protected title = '';

    static override query<TModel extends AbstractElasticActiveRecord>(this: new () => TModel, modelClass: IModelSource<TModel> | null = null): TestModelQuery<TModel> {
        return new TestModelQuery<TModel>(modelClass ?? this);
    }

    override elasticColumn(): string {
        return '_data';
    }

    getId(): number | null {
        return this.id ?? null;
    }

    setTitle(title: string): void {
        this.title = title;
    }

    override tableName(): string {
        return (this.constructor as typeof Article).table;
    }
}

/**
 * Product model, with a JSON column and a schema column of their own names: `data` and `sid`.
 */
export class Product extends AbstractElasticActiveRecord {
    static table = '{{%products}}';

    protected id?: number;

    protected name = '';

    static override query<TModel extends AbstractElasticActiveRecord>(this: new () => TModel, modelClass: IModelSource<TModel> | null = null): TestModelQuery<TModel> {
        return new TestModelQuery<TModel>(modelClass ?? this);
    }

    override elasticColumn(): string {
        return 'data';
    }

    override elasticSchemaColumn(): string {
        return 'sid';
    }

    getId(): number | null {
        return this.id ?? null;
    }

    setName(name: string): void {
        this.name = name;
    }

    override tableName(): string {
        return (this.constructor as typeof Product).table;
    }
}

/**
 * Tag model, with the default names of the two columns.
 */
export class Tag extends AbstractElasticActiveRecord {
    static table = '{{%tags}}';

    protected id?: number;

    protected name = '';

    static override query<TModel extends AbstractElasticActiveRecord>(this: new () => TModel, modelClass: IModelSource<TModel> | null = null): TestModelQuery<TModel> {
        return new TestModelQuery<TModel>(modelClass ?? this);
    }

    getId(): number | null {
        return this.id ?? null;
    }

    setName(name: string): void {
        this.name = name;
    }

    override tableName(): string {
        return (this.constructor as typeof Tag).table;
    }
}
