-- Recovered from feature/custom-gift-categories-no-economic.
-- Explicitly staged on feature branch and absent from Supabase migration history.
-- Archive only; do not apply without separate product-category approval.
insert into public.categories (slug, name_ar, name_en, sort_order, is_active)
values ('shoes','الأحذية','Shoes',9,true),('electronics','الإلكترونيات','Electronics',10,true),('jewelry','المجوهرات','Jewelry',11,true)
on conflict (slug) do nothing;
insert into public.categories (slug, name_ar, name_en, parent_id, sort_order, is_active)
select v.slug,v.name_ar,v.name_en,parent.id,v.sort_order,true
from (values ('gold','الذهب','Gold',1),('silver','الفضة','Silver',2),('diamonds','الألماس','Diamonds',3)) as v(slug,name_ar,name_en,sort_order)
join public.categories parent on parent.slug='jewelry'
on conflict (slug) do nothing;
