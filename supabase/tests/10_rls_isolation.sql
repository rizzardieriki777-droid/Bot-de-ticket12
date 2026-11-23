\set ON_ERROR_STOP off
insert into auth.users (id, email) values ('11111111-1111-1111-1111-111111111111','a@x.com'),('22222222-2222-2222-2222-222222222222','b@x.com');
select 'profiles criados por trigger' as t, count(*) from public.profiles;
-- catálogo público
insert into public.foods (name, brand, source, source_ref, barcode, kcal_100g, visibility) values ('Aveia em flocos','Quaker','open_food_facts','789001',  '7891000100103', 394, 'public');
insert into public.foods (name, source, source_ref, visibility, created_by, confidence) values ('Segredo do B','user','b1','private','22222222-2222-2222-2222-222222222222','user_submitted');

set role authenticated;
set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
select 'A vê só seu perfil' as t, count(*) from public.profiles;
select 'A vê alimento público, não o privado de B' as t, count(*) from public.foods;
insert into public.water_logs (user_id, logged_on, amount_ml) values ('11111111-1111-1111-1111-111111111111', current_date, 300);
-- A tenta inserir em nome de B (deve falhar)
insert into public.water_logs (user_id, logged_on, amount_ml) values ('22222222-2222-2222-2222-222222222222', current_date, 300);
-- A tenta inserir alimento público (deve falhar)
insert into public.foods (name, source, visibility, created_by, confidence) values ('fake oficial','open_food_facts','public','11111111-1111-1111-1111-111111111111','verified');
-- A cria alimento privado próprio (ok)
insert into public.foods (name, source, visibility, created_by, confidence) values ('Meu pão','user','private','11111111-1111-1111-1111-111111111111','user_submitted');
-- A tenta escrever em recipes (deve falhar)
insert into public.recipes (slug,category,title,servings,ingredients,steps,kcal_serving,protein_g,carbs_g,fat_g,nutrition_method,source_name) values ('x','doces','x',1,'[]','{a}',1,1,1,1,'source_provided','x');

set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
select 'B não vê água de A' as t, count(*) from public.water_logs;
select 'B vê seu alimento privado + público' as t, count(*) from public.foods;
update public.profiles set display_name = 'hack' where id = '11111111-1111-1111-1111-111111111111';
select 'B não consegue alterar perfil de A (0 linhas)' as t, count(*) from public.profiles where display_name = 'hack';
select 'busca por código de barras' as t, name from public.search_foods('7891000100103');
select 'busca por nome parcial' as t, name from public.search_foods('aveia');
reset role;
-- cascade: apagar usuário apaga os dados
delete from auth.users where id = '11111111-1111-1111-1111-111111111111';
select 'após excluir A: água restante' as t, count(*) from public.water_logs;
select 'após excluir A: perfis' as t, count(*) from public.profiles;
-- constraint: medições vazias rejeitadas
insert into public.body_measurements (user_id, measured_on) values ('22222222-2222-2222-2222-222222222222', current_date);
