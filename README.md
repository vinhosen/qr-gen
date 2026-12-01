# qr generator (qr-gen)

เว็บไซต์ **qr-gen** ([https://vinhosen.github.io/qr-gen/](https://vinhosen.github.io/qr-gen/)) สำหรับโปรเจค **qr generator** — เครื่องมือสร้าง QR Code แบบ Full-Bleed 1:1 ไร้ Quiet Zone ชิดขอบ 100%

## ความสามารถหลัก

- อัตราส่วนภาพ **1:1** เต็มกรอบ (0px Quiet Zone ไม่มีขอบขาวหรือกรอบตกแต่ง)
- รองรับการส่งออก **PNG (32-bit RGBA)**, **SVG** และ **WebP (Lossless VP8L)**
- เลือกความละเอียดได้ตั้งแต่ `512 px`, `1,024 px`, `1,200 px`, `2,048 px` และ `4,096 px` โดยขยายโมดูลเป็นจำนวนเต็มเท่ากันเพื่อให้ขอบคมชัด
- รองรับพื้นหลังสีขาว (`#FFFFFF`) และพื้นหลังโปร่งใส (`RGBA`)
- รองรับธีมสว่างและธีมมืด (Light / Dark Mode)

## โครงสร้างไฟล์

- `index.html` — หน้าหลักของเว็บไซต์ **qr-gen** (`qr generator`)
- `assets/js/qr-exporter.js` — โมดูลเข้ารหัสและส่งออก PNG (RGBA), SVG และ WebP แบบ Full-Bleed 1:1
- `assets/js/qrcode-lib.js` — ไลบรารีสร้างเมทริกซ์ QR Code ฝั่ง Client
- `assets/js/site.js` — ระบบจัดการธีมและการแจ้งเตือน Toast
- `assets/css/swiss-editorial.css` — สไตล์ชีตระบบ Swiss Editorial
