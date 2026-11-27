import Link from 'next/link';
import { Activity, ArrowRight, Database, Radio, ShieldCheck } from 'lucide-react';

const steps = [
  { icon: Radio, title: 'จำลองข้อมูลเซนเซอร์', detail: 'Node-RED สร้างค่าตัวอย่างทุก 5 วินาที' },
  { icon: Database, title: 'เก็บประวัติ', detail: 'InfluxDB เก็บข้อมูลตามเวลาเพื่อดูย้อนหลัง' },
  { icon: Activity, title: 'ติดตามบน Dashboard', detail: 'ดูค่าล่าสุด สถานะ และกราฟของแต่ละอุปกรณ์' },
];

export default function Main() {
  return (
    <main className="min-h-dvh bg-[#E6EDF5] text-[#101828]">
      <header className="border-b border-[#1B2A4A]/10 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <div className="flex items-center gap-3 text-[#1B2A4A]"><span className="flex size-10 items-center justify-center rounded-xl bg-[#1B2A4A] text-white"><Activity aria-hidden="true" size={22} /></span><span className="text-lg font-semibold">Smart Ward Monitor</span></div>
          <nav aria-label="บัญชีผู้ใช้" className="flex items-center gap-3 text-sm"><span className="hidden text-slate-600 sm:inline">ต้องการบัญชี? ติดต่อ admin</span><Link className="rounded-lg border border-[#1B2A4A] px-3 py-2 font-medium text-[#1B2A4A] hover:bg-[#E6EDF5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B2A4A]" href="/auth/login">เข้าสู่ระบบ</Link></nav>
        </div>
      </header>
      <section className="mx-auto grid max-w-6xl gap-10 px-5 py-14 sm:px-8 lg:grid-cols-[minmax(0,1.2fr)_minmax(18rem,0.8fr)] lg:items-center lg:py-24">
        <div>
          <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-[#1B2A4A]/15 bg-white px-3 py-1.5 text-sm font-medium text-[#1B2A4A]"><span className="size-2 rounded-full bg-[#3DD6A6]" />ระบบสาธิตด้วยข้อมูลจำลอง</p>
          <h1 className="max-w-3xl text-4xl font-semibold leading-tight tracking-tight text-[#1B2A4A] sm:text-5xl lg:text-6xl">ข้อมูลเซนเซอร์ที่อ่านง่าย ในเวลาที่ต้องดูแลผู้ป่วย</h1>
          <p className="mt-6 max-w-2xl text-base leading-8 text-slate-700 sm:text-lg">ติดตามค่าล่าสุดและประวัติของอุปกรณ์ในหอผู้ป่วย พร้อมแยกสถานะข้อมูลเก่าและข้อมูลที่ต้องตรวจสอบอย่างชัดเจน</p>
          <div className="mt-8 flex flex-wrap gap-3"><Link href="/auth/login?next=%2FPatientMonitor" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#1B2A4A] px-5 py-3 font-semibold text-white hover:bg-[#263d69] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B2A4A]">เข้าสู่ Dashboard <ArrowRight aria-hidden="true" size={18} /></Link></div>
          <p className="mt-5 flex items-start gap-2 text-sm leading-6 text-slate-600"><ShieldCheck aria-hidden="true" className="mt-0.5 shrink-0" size={17} />ข้อมูลและผู้ป่วยในโครงการนี้เป็นข้อมูลสมมติ ไม่ใช่ระบบเฝ้าระวังทางคลินิก</p>
        </div>
        <div className="rounded-3xl border border-[#1B2A4A]/10 bg-white p-6 shadow-sm sm:p-8" aria-label="ขั้นตอนการทำงานของระบบ">
          <h2 className="text-xl font-semibold text-[#1B2A4A]">จากเซนเซอร์ถึงหน้าจอ</h2>
          <ol className="mt-6 space-y-0">{steps.map(({ icon: Icon, title, detail }, index) => <li key={title} className="relative flex gap-4 pb-7 last:pb-0"><span className="relative z-10 flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#E6EDF5] text-[#1B2A4A]"><Icon aria-hidden="true" size={20} /></span>{index < steps.length - 1 && <span aria-hidden="true" className="absolute bottom-1 left-5 top-10 w-px bg-[#1B2A4A]/15" />}<div className="pt-0.5"><h3 className="font-semibold text-[#101828]">{title}</h3><p className="mt-1 text-sm leading-6 text-slate-600">{detail}</p></div></li>)}</ol>
        </div>
      </section>
    </main>
  );
}
