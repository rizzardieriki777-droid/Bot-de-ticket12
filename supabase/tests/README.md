# Testes do banco

Valida a migração e o isolamento RLS num PostgreSQL comum (sem Supabase), usando stubs de `auth`/`storage`.

```bash
createdb zv_test
psql -d zv_test -v ON_ERROR_STOP=1 -f supabase/tests/00_supabase_stubs.sql
psql -d zv_test -v ON_ERROR_STOP=1 -f supabase/migrations/0001_core.sql
psql -d zv_test -f supabase/tests/10_rls_isolation.sql
```

Erros esperados em `10_rls_isolation.sql` (provam que o bloqueio funciona): inserção em nome de outro usuário,
alimento "público" criado por cliente, escrita em `recipes` e medição corporal sem nenhum valor.
