alter table public.cart_snag_offers drop constraint cart_snag_offers_food_group_check,
add constraint cart_snag_offers_food_group_check check (food_group in ('meat','dairy','vegetables','fruits','grains','grocery','household'));
