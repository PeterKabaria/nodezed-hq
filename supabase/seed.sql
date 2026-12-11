-- Starting portfolio, the income-sprint tasks and the first prospects. Safe to run once after the migrations.
insert into businesses (id, name, segment, state, url) values
  ('revit-addin', 'NodeZED Revit Add-in', 'AEC', 'building', null),
  ('load-schedule', 'Load Schedule Calculator', 'AEC', 'live', 'https://nodezed.com'),
  ('web-tools', 'nodezed.com engineering web tools', 'AEC', 'live', 'https://nodezed.com'),
  ('timbrik', 'Timbrik Studio (SketchUp)', 'AEC', 'building', null),
  ('studio', 'NodeZED Studio', 'Builders', 'building', null),
  ('channelpilot', 'ChannelPilot', 'Builders', 'idea', null),
  ('web-services', 'Done-for-you websites and automation', 'Services', 'live', 'https://www.nodezedlabs.com/services'),
  ('engineering-services', 'Electrical design services', 'Services', 'idea', null)
on conflict (id) do nothing;

insert into tasks (title, assignee, status, priority, business_id, why, where_, materials, cost_usd, expected_outcome, evidence_required, needs_approval, approval_reason, created_by) values
  ('Send the first 10 service messages yourself (see Services prospects below)', 'peter', 'open', 1, 'web-services',
   'Done-for-you websites are the fastest route to the first KES 80,000 checkpoint',
   'Your own WhatsApp. Spend about 2 minutes on Google Maps first to check each business is still open and still has no working site',
   'Phone with WhatsApp; offers and prices in docs/services.md', 0,
   'At least one call booked; one Launch Site sold at KES 20,000', 'Status updated for each prospect on this dashboard', false, null, 'ceo'),
  ('Run one real $1 Paystack payment, renewal and cancellation on the Load Schedule Calculator', 'peter', 'open', 1, 'load-schedule',
   'No income work counts until checkout is proven to take real money', 'nodezedlabs.com, from your phone or laptop', 'A card or M-Pesa with at least $1', 1,
   'Payment shows in Paystack and in the HQ ledger within a minute', 'Paystack reference number', true, 'Spends money', 'ceo');

insert into prospects (id, business_name, area, phone, evidence, source_url, website, offer, message_key) values
  ('p01', 'Burhani Medical Services', 'Wabera St, Thika', '+254 734 570110', 'No website on the listing; Facebook page only; listing updated 10 Oct 2024', 'https://www.businesslist.co.ke/company/96206/burhani-medical-services', null, 'launch-site', 'A'),
  ('p02', 'The Dental Centre', 'Regal Plaza, Westlands', '0786 580791', 'Has a site, but its footer says © 2022 and appointments only go through a contact page', 'https://www.businesslist.co.ke/company/112732/the-dental-centre', 'thedentalcentre.co.ke', 'booking', 'C'),
  ('p03', 'Suva Dental Care', 'Fedha, Embakasi', '0752 693540', 'Listed site suvadentalcare.co.ke did not respond when checked on 11 Dec', 'https://www.businesslist.co.ke/company/145070/suva-dental-care', 'suvadentalcare.co.ke', 'launch-site', 'B'),
  ('p04', 'The Eastern Dental Practice', 'Utawala, Eastern Bypass', '0714 220 120', 'Listed site easterndental.co.ke did not respond when checked on 11 Dec', 'https://www.businesslist.co.ke/company/143094/theeasterndentalpractice', 'easterndental.co.ke', 'launch-site', 'B'),
  ('p05', 'Moonlight Dental Centre', 'Nairobi', '020 4400282', 'No website on the listing', 'https://www.businesslist.co.ke/company/145842/moonlight-dental-centre', null, 'launch-site', 'A'),
  ('p06', 'Lavington Dental Suite', 'Lavington Green, James Gichuru Rd', '020 2338377', 'No website on the listing', 'https://www.businesslist.co.ke/company/96687/lavington-dental-suite', null, 'launch-site', 'A'),
  ('p07', 'Ascent Medmart', 'Langata South Rd, Karen', '+254 734 683710', 'Only pharmacy on page 1 of its category without a website link', 'https://www.businesslist.co.ke/company/142842/ascent-medmart', null, 'pay-shop', 'D'),
  ('p08', 'Perfectly Polished Nail & Beauty Parlor', 'Savannah Rd, Donholm', '0724 686524', 'No website on the listing', 'https://www.businesslist.co.ke/company/112572/perfectly-polished', null, 'launch-site', 'A'),
  ('p09', 'Dida Beauty Parlour & Salon', 'Kasarani Biashara Centre', '0726 865668', 'No website on the listing', 'https://www.businesslist.co.ke/company/147189/dida-beauty-parloursalon', null, 'launch-site', 'A'),
  ('p10', 'Nawiri Scents and Style', 'Yaya Court, Chania Ave', '0721 404525', 'No website on the listing; sells scents', 'https://www.businesslist.co.ke/company/98018/nawiri-scents-and-style', null, 'pay-shop', 'D'),
  ('p11', 'Ashleys Salon & Barber Shop', 'Lower Kabete Rd', '020 2327733', 'No website on the listing', 'https://www.businesslist.co.ke/company/8377/ashleys-salonbarber-shop', null, 'launch-site', 'A'),
  ('p12', 'Ciao Bella Nails & Beauty', 'Bishop Magua Centre, Ngong Rd', '020 8047404', 'No website on the listing', 'https://www.businesslist.co.ke/company/97949/ciao-bella-nailsbeauty', null, 'launch-site', 'A'),
  ('p13', 'Beauty Aromatic Spa & Unisex Salon', 'Regal Plaza, Limuru Rd', '+254 733 513833', 'No website on the listing', 'https://www.businesslist.co.ke/company/8385/beauty-aromatic-spaunisex-salon', null, 'launch-site', 'A'),
  ('p14', 'Chapati Clinic', 'Nairobi', '+254 746 728245', 'No website on the listing (restaurant)', 'https://www.businesslist.co.ke/company/147330/chapati-clinic', null, 'pay-food', 'D'),
  ('p15', 'Rucha Tyres', 'Kirinyaga Rd, Nairobi', '+254 724 256559', 'No website on the listing; listed twice', 'https://www.businesslist.co.ke/company/146527/rucha-tyres', null, 'launch-site', 'A'),
  ('p16', 'City Motorcycles & Auto Ltd', 'Lords House, near Globe Roundabout', '+254 714 426292', 'No website on the listing', 'https://www.businesslist.co.ke/company/81968/city-motorcycles-k-ltd', null, 'launch-site', 'A'),
  ('p17', 'Jaivis Auto Service Ltd', 'Malakisi Rd, off Lunga Lunga Rd', '+254 722 412911', 'No website on the listing (garage)', 'https://www.businesslist.co.ke/company/40049/jaivis-auto-service-ltd', null, 'launch-site', 'A'),
  ('p18', 'Generations Tyres Ltd', 'Kenyatta Ave, Nakuru', '+254 797 791610', 'No website on the listing', 'https://www.businesslist.co.ke/company/38717/generations-tyres-ltd', null, 'launch-site', 'A'),
  ('p19', 'Bhola Auto Spares & Services Ltd', 'Biashara St, Nakuru', '0722 344444', 'No website on the listing', 'https://www.businesslist.co.ke/company/5823/bhola-auto-sparesservices-ltd', null, 'pay-spares', 'D'),
  ('p20', 'Safari Motor Services', 'Isaac Salat Rd, Kericho', '+254 712 336841', 'No website on the listing', 'https://www.businesslist.co.ke/company/5285/safari-motor-services', null, 'launch-site', 'A')
on conflict (id) do nothing;
