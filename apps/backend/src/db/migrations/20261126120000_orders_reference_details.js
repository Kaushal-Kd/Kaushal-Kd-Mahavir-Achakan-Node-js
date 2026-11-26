/**
 * Several reference people per booking: [{ name, number }] as JSON text.
 * `reference_name` stays as the one-line summary every list and print already shows.
 */

/** @param {import('knex').Knex} knex */
export async function up(knex) {
  const has = await knex.schema.hasColumn('orders', 'reference_details');
  if (has) return;
  await knex.schema.alterTable('orders', (t) => {
    t.text('reference_details').nullable();
  });
}

/** @param {import('knex').Knex} knex */
export async function down(knex) {
  const has = await knex.schema.hasColumn('orders', 'reference_details');
  if (!has) return;
  await knex.schema.alterTable('orders', (t) => {
    t.dropColumn('reference_details');
  });
}
