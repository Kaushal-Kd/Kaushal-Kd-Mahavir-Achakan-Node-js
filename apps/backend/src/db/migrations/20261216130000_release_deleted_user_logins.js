/**
 * Users deleted before deletes released their login phone / username still
 * hold them, blocking a new user with the same number. A user counts as
 * deleted when it is inactive and its latest users audit entry is DELETE
 * (a plain deactivate is an UPDATE and keeps its login).
 */
export async function up(knex) {
  if (!(await knex.schema.hasTable('audit_logs'))) return;
  const rows = await knex('users as u')
    .where('u.is_active', false)
    .where((qb) => qb.whereNotNull('u.login_phone').orWhereNotNull('u.username'))
    .select('u.id');
  for (const { id } of rows) {
    const last = await knex('audit_logs')
      .where({ entity: 'users', entity_id: String(id) })
      .orderBy('created_at', 'desc')
      .orderBy('id', 'desc')
      .first('action');
    if (last?.action !== 'DELETE') continue;
    await knex('users').where({ id }).update({ login_phone: null, username: null });
  }
}

export async function down() {}
