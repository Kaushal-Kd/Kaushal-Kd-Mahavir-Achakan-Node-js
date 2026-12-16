/**
 * Manual paper bill-book number on sales, same as bookings (free text, not unique).
 */

/** @param {import('knex').Knex} knex */
export async function up(knex) {
  const hasColumn = await knex.schema.hasColumn('sales', 'bill_book_no');
  if (!hasColumn) {
    await knex.schema.alterTable('sales', (t) => {
      t.string('bill_book_no', 50).nullable();
      t.index(['shop_id', 'bill_book_no'], 'idx_sales_shop_bill_book_no');
    });
  }
}

/** @param {import('knex').Knex} knex */
export async function down(knex) {
  const hasColumn = await knex.schema.hasColumn('sales', 'bill_book_no');
  if (hasColumn) {
    await knex.schema.alterTable('sales', (t) => {
      t.dropIndex(['shop_id', 'bill_book_no'], 'idx_sales_shop_bill_book_no');
      t.dropColumn('bill_book_no');
    });
  }
}
