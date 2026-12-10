-- Tugas awal dari SOP Gudang Hosela Shop (3 halaman). Owner dapat mengubah
-- semuanya lewat aplikasi. Seed tidak menargetkan akun tertentu.
with seed(seed_key,jabatan,title,instructions,schedule_type,weekday,month_day,due_time,allow_na) as (
  values
  ('SOPGUDANG-KG-01','Kepala Gudang','Piket pagi area kerja','Bersihkan dan rapikan area kerja sebelum operasional packing.','DAILY',null,null,null,false),
  ('SOPGUDANG-KG-02','Kepala Gudang','Briefing pagi 5 menit','Sampaikan target pesanan harian dan pembagian fokus kerja tim.','DAILY',null,null,null,false),
  ('SOPGUDANG-KG-03','Kepala Gudang','Kontrol operasional gudang','Pantau kelancaran proses pesanan dan beri instruksi kepada tim bila perlu.','DAILY',null,null,null,false),
  ('SOPGUDANG-KG-04','Kepala Gudang','Bantu picking dan packing','Turun tangan membantu fulfillment agar pesanan cepat selesai.','DAILY',null,null,null,false),
  ('SOPGUDANG-KG-05','Kepala Gudang','Jaga area steril gudang','Pastikan kurir, supplier, dan tamu hanya berada di area serah terima depan.','DAILY',null,null,null,false),
  ('SOPGUDANG-KG-06','Kepala Gudang','Tangani stok kosong pesanan','Jika barang atau varian kosong fisik, segera hubungi pelanggan atau pihak terkait dan cari solusi.','CONDITIONAL',null,null,null,true),
  ('SOPGUDANG-KG-07','Kepala Gudang','Bantu bongkar muat inbound','Jika barang supplier datang, bantu bongkar muat, termasuk saat jam istirahat.','CONDITIONAL',null,null,null,true),
  ('SOPGUDANG-KG-08','Kepala Gudang','Konfirmasi jumlah koli ke Owner','Terima jumlah koli dari Admin Gudang 2 lalu teruskan kepada Owner.','CONDITIONAL',null,null,null,true),
  ('SOPGUDANG-KG-09','Kepala Gudang','Karantina dan potong stok rusak','Tentukan area karantina barang tidak layak dan potong stoknya di AsistenStok.','CONDITIONAL',null,null,null,true),
  ('SOPGUDANG-KG-10','Kepala Gudang','Backup tugas admin yang absen','Ambil alih tugas operasional Admin 1/2 yang berhalangan dan beri instruksi lanjutan.','CONDITIONAL',null,null,null,true),
  ('SOPGUDANG-KG-11','Kepala Gudang','Terima rekap retur mingguan','Jumat 16.30 WIB: periksa jumlah retur masuk stok kembali dan yang rusak/karantina dari Admin Gudang 1.','WEEKLY',5,null,'16:30'::time,false),
  ('SOPGUDANG-KG-12','Kepala Gudang','Pimpin general cleaning','Sabtu 17.20 WIB: pimpin pembersihan Gudang A, Gudang B, toilet, dan penataan seluruh barang.','WEEKLY',6,null,'17:20'::time,false),
  ('SOPGUDANG-KG-13','Kepala Gudang','Periksa perangkat kerja','Tanggal 1: cek printer thermal, scanner, Hosela Warehouse, dan AsistenStok.','MONTHLY',null,1,null,false),
  ('SOPGUDANG-KG-14','Kepala Gudang','Pimpin stock opname','Hari terakhir bulan: cocokkan jumlah fisik seluruh rak dengan data sistem dan tindak lanjuti selisih.','MONTH_END',null,null,null,false),

  ('SOPGUDANG-A1-01','Admin Gudang 1','Piket pagi Gudang A','Bersihkan dan rapikan Gudang A serta area kerja sendiri sebelum operasional.','DAILY',null,null,null,false),
  ('SOPGUDANG-A1-02','Admin Gudang 1','Ikuti briefing pagi','Terima target pesanan dan pembagian fokus dari Kepala Gudang.','DAILY',null,null,null,false),
  ('SOPGUDANG-A1-03','Admin Gudang 1','Picking dan packing pesanan','Bantu pemrosesan pesanan sepanjang jam kerja.','DAILY',null,null,null,false),
  ('SOPGUDANG-A1-04','Admin Gudang 1','Proses retur saat senggang','Buka paket retur, cek kelayakan, lakukan perbaikan awal, dan pindahkan yang tidak layak ke karantina.','CONDITIONAL',null,null,null,true),
  ('SOPGUDANG-A1-05','Admin Gudang 1','Serahkan paket outbound','Temui kurir, hitung fisik paket yang diserahkan, lalu konfirmasi scan outbound di aplikasi Hosela.','CONDITIONAL',null,null,null,true),
  ('SOPGUDANG-A1-06','Admin Gudang 1','Closing rak Gudang A','Pastikan seluruh barang rapi pada tempatnya dan tidak ada yang terselip.','DAILY',null,null,null,false),
  ('SOPGUDANG-A1-07','Admin Gudang 1','Closing halaman depan','Rapikan barang di luar kantor dan sapu halaman depan.','DAILY',null,null,null,false),
  ('SOPGUDANG-A1-08','Admin Gudang 1','Bantu bongkar muat inbound','Jika barang supplier datang, ikut bongkar muat, termasuk saat jam istirahat setelah dipanggil Admin 2.','CONDITIONAL',null,null,null,true),
  ('SOPGUDANG-A1-09','Admin Gudang 1','Terima retur saat istirahat','Jika kurir datang membawa retur saat jam istirahat, respons dan terima paket.','CONDITIONAL',null,null,null,true),
  ('SOPGUDANG-A1-10','Admin Gudang 1','Laporkan rekap retur','Jumat 16.30 WIB: laporkan jumlah barang yang kembali ke stok dan yang masuk karantina/rusak total kepada Kepala Gudang.','WEEKLY',5,null,'16:30'::time,false),
  ('SOPGUDANG-A1-11','Admin Gudang 1','General cleaning','Sabtu 17.20 WIB: bersihkan Gudang A, Gudang B, toilet, dan kembalikan barang ke tempatnya.','WEEKLY',6,null,'17:20'::time,false),
  ('SOPGUDANG-A1-12','Admin Gudang 1','Inspeksi Gudang A','Tanggal 15: cek seluruh sudut Gudang A, palet lembap, dinding berair, dan tanda rayap.','MONTHLY',null,15,null,false),
  ('SOPGUDANG-A1-13','Admin Gudang 1','Ikut stock opname','Hari terakhir bulan: hitung fisik rak gudang dan cocokkan dengan data sistem bersama tim.','MONTH_END',null,null,null,false),

  ('SOPGUDANG-A2-01','Admin Gudang 2','Piket pagi Gudang B','Bersihkan dan rapikan Gudang B serta area kerja sendiri sebelum operasional.','DAILY',null,null,null,false),
  ('SOPGUDANG-A2-02','Admin Gudang 2','Ikuti briefing pagi','Terima target pesanan dan pembagian fokus dari Kepala Gudang.','DAILY',null,null,null,false),
  ('SOPGUDANG-A2-03','Admin Gudang 2','Picking dan packing pesanan','Bantu pemrosesan pesanan sepanjang jam kerja.','DAILY',null,null,null,false),
  ('SOPGUDANG-A2-04','Admin Gudang 2','Terima dan hitung inbound','Saat barang supplier datang, pimpin penerimaan, hitung total koli, dan laporkan kepada Kepala Gudang.','CONDITIONAL',null,null,null,true),
  ('SOPGUDANG-A2-05','Admin Gudang 2','Panggil tim untuk bongkar muat','Panggil Admin 1 dan Kepala Gudang, termasuk saat barang datang pada jam istirahat.','CONDITIONAL',null,null,null,true),
  ('SOPGUDANG-A2-06','Admin Gudang 2','Simpan dan scan inbound','Pastikan seluruh barang supplier disimpan di dalam, lalu scan inbound di Hosela Warehouse.','CONDITIONAL',null,null,null,true),
  ('SOPGUDANG-A2-07','Admin Gudang 2','Closing Gudang B','Pastikan tidak ada barang berantakan, jatuh, atau tertinggal di luar kantor.','DAILY',null,null,null,false),
  ('SOPGUDANG-A2-08','Admin Gudang 2','Matikan listrik dan kunci akses','Matikan kelistrikan, lalu periksa kunci pintu keluar dan pintu menuju Gudang B.','DAILY',null,null,null,false),
  ('SOPGUDANG-A2-09','Admin Gudang 2','Cek perlengkapan packing','Rabu: cek kardus, lakban, plastik, bubble wrap; laporkan stok menipis sebelum habis.','WEEKLY',3,null,null,false),
  ('SOPGUDANG-A2-10','Admin Gudang 2','General cleaning','Sabtu 17.20 WIB: bersihkan Gudang A, Gudang B, toilet, dan kembalikan barang ke tempatnya.','WEEKLY',6,null,'17:20'::time,false),
  ('SOPGUDANG-A2-11','Admin Gudang 2','Inspeksi Gudang B','Tanggal 15: cek seluruh sudut Gudang B, palet lembap, dinding berair, dan tanda rayap.','MONTHLY',null,15,null,false),
  ('SOPGUDANG-A2-12','Admin Gudang 2','Ikut stock opname','Hari terakhir bulan: hitung fisik rak gudang dan cocokkan dengan data sistem bersama tim.','MONTH_END',null,null,null,false)
)
insert into public.work_checklist_tasks(seed_key,title,instructions,target_rules,
  schedule_type,weekday,month_day,due_time,allow_not_applicable)
select s.seed_key,s.title,s.instructions,
  jsonb_build_array(jsonb_build_object('type','JABATAN','bagian','Gudang','jabatan',s.jabatan)),
  s.schedule_type,s.weekday,s.month_day,s.due_time,s.allow_na
from seed s on conflict(seed_key) do nothing;

insert into public.work_checklist_task_versions(task_id,version,snapshot)
select t.id,t.version,to_jsonb(t) from public.work_checklist_tasks t
where t.seed_key like 'SOPGUDANG-%'
  and not exists(select 1 from public.work_checklist_task_versions v
    where v.task_id=t.id and v.version=t.version);
