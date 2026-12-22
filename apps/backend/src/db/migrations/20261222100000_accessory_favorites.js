/**
 * Shop-wide favourite accessories, shown first in the booking accessory pickers.
 * Kept in its own small table so the accessory list queries stay unchanged.
 */
export async function up(knex) {
  if (await knex.schema.hasTable('accessory_favorites')) return;
  await knex.schema.createTable('accessory_favorites', (t) => {
    t.uuid('shop_id').notNullable();
    t.uuid('accessory_id').notNullable();
    t.uuid('created_by').nullable();
    t.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
    t.primary(['shop_id', 'accessory_id']);
  });
}

export async function down(knex) {
  await knex.schema.dropTableIfExists('accessory_favorites');
}
