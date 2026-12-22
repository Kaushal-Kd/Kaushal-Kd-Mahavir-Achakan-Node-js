/**
 * Per-product token print stamp, so printing only some products no longer marks the whole
 * booking's product tokens as printed.
 */
export async function up(knex) {
  if (await knex.schema.hasColumn('order_items', 'token_printed_at')) return;
  await knex.schema.alterTable('order_items', (t) => {
    t.timestamp('token_printed_at').nullable();
  });
}

export async function down(knex) {
  if (!(await knex.schema.hasColumn('order_items', 'token_printed_at'))) return;
  await knex.schema.alterTable('order_items', (t) => {
    t.dropColumn('token_printed_at');
  });
}
