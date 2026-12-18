/** Deleted drafts are kept (marked deleted_at) so a draft removed by mistake can be restored. */
export async function up(knex) {
  if (await knex.schema.hasColumn('drafts', 'deleted_at')) return;
  await knex.schema.alterTable('drafts', (t) => {
    t.timestamp('deleted_at').nullable();
    t.index(['shop_id', 'kind', 'deleted_at'], 'drafts_shop_kind_deleted_idx');
  });
}

export async function down(knex) {
  if (!(await knex.schema.hasColumn('drafts', 'deleted_at'))) return;
  await knex.schema.alterTable('drafts', (t) => {
    t.dropIndex(['shop_id', 'kind', 'deleted_at'], 'drafts_shop_kind_deleted_idx');
    t.dropColumn('deleted_at');
  });
}
