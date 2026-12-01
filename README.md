# Template_Doc — คลังเทมเพลตเอกสารราชการ & DOBM QR Studio

เว็บไซต์รวบรวมเทมเพลตเอกสารราชการสำหรับการจัดประชุม และเครื่องมือสร้าง QR Code ชิดขอบ 100% (**DOBM QR Studio**) ออกแบบในสไตล์ **Blog / Editorial + Swiss Grid-based**

## โครงสร้างหน้าเว็บ (Multi-page)

- `index.html` — หน้าหลัก (Editorial Front Page & Archive Overview) พร้อมตัวกรองหมวดหมู่และ Quick Preview Drawer
- `templates.html` — คลังเทมเพลตแบบแบ่งหน้าจอ (Structure Inspector) และ Checklist เตรียมจัดประชุม
- `template-detail.html` — หน้าแสดงรายละเอียดเชิงลึกของแต่ละเอกสาร (`?doc=01` ถึง `06`) พร้อมข้อความต้นแบบที่คัดลอกได้
- `qr-studio.html` — **DOBM QR Studio** (ปรับแต่งจาก [vinhosen/dobm-qr-studio](https://github.com/vinhosen/dobm-qr-studio) ให้เข้ากับระบบดีไซน์ Swiss Editorial) รองรับการส่งออก QR Code แบบ Full-Bleed 1:1 ไร้ Quiet Zone ในรูปแบบ PNG (RGBA), SVG และ WebP ทุกความละเอียด
- `guide.html` — คู่มือลำดับการเตรียมเอกสารราชการ + ตัวแปลงเลขไทย–อารบิก (`๐–๙` ↔ `0–9`) และตัวจัดรูปแบบวันที่ราชการไทย

## รายการเทมเพลตเอกสาร (.docx)

| รหัส | ชื่อเอกสาร | ไฟล์ต้นทาง |
| --- | --- | --- |
| 01 | หนังสือเชิญประชุม | `templates/01-invitation-letter.docx` |
| 02 | ระเบียบวาระการประชุม | `templates/02-meeting-agenda.docx` |
| 03 | กำหนดการประชุม | `templates/03-meeting-schedule.docx` |
| 04 | แบบตอบรับการเข้าร่วมการประชุม | `templates/04-attendance-reply.docx` |
| 05 | สิ่งที่ส่งมาด้วย QR Code และ Link | `templates/05-qr-and-links.docx` |
| 06 | ข้อมูลการวางแผนการประชุม | `templates/06-meeting-planning.docx` |
