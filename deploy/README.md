# Deploy ERP Add-on ขึ้น Ubuntu (<SERVER_IP>)

> แทน `<SERVER_IP>` ด้วย IP ของเซิร์ฟเวอร์จริง (เก็บไว้นอก repo)

> ร่างใหม่ที่เขียนจากไฟล์ใน `deploy/`, `.env.example` และ `server/` ไม่ใช่ฉบับเดิม
> ขั้นตอนที่ยังไม่เคยลองบนเครื่องจริงมี `TODO` กำกับ ให้ตรวจก่อนใช้

## ภาพรวม

```
เบราว์เซอร์ ──HTTPS :8880──► nginx ──/            ► /opt/erp-addon/dist  (Vue build)
                                   └─/api/ ──────► Express 127.0.0.1:3001 (systemd)
                                                         └──► PostgreSQL (ADempiere) :5432
```

- nginx เสิร์ฟหน้าเว็บที่ build แล้ว (`dist/`) และส่ง `/api/` ต่อให้ Express
- Express รันเป็น service ผ่าน systemd ภายใต้ผู้ใช้ `erpapp`
- ตั้งค่าและรหัสผ่านฐานข้อมูลอยู่ใน `/opt/erp-addon/.env` (ห้าม commit)

## ไฟล์ในโฟลเดอร์นี้

| ไฟล์ | ติดตั้งไปที่ | หน้าที่ |
|---|---|---|
| `erp-addon.service` | `/etc/systemd/system/erp-addon.service` | รัน `node server/index.js` |
| `nginx-erp-addon.conf` | `/etc/nginx/sites-available/erp-addon` | HTTPS พอร์ต 8880, เสิร์ฟ `dist/`, proxy `/api/` |

## สิ่งที่ต้องมีบนเซิร์ฟเวอร์

- Node.js (ตรวจพาธด้วย `which node`) ถ้าไม่ใช่ `/usr/local/bin/node` ให้แก้ `ExecStart` ใน `erp-addon.service`
  อย่าใช้ Node เก่าจาก apt
- nginx, openssl
- เข้าถึง PostgreSQL ของ ADempiere ได้ (host/port/ผู้ใช้ตามที่ตั้งใน `.env`)
- พอร์ต 8880 ต้องว่าง ตรวจด้วย: `sudo ss -ltnp | grep ':8880 '`

## ขั้นตอน deploy ครั้งแรก

1. **Build หน้าเว็บ** (บนเครื่องพัฒนา)
   ```
   pnpm install
   pnpm build          # ได้โฟลเดอร์ dist/
   ```

2. **สร้างผู้ใช้และโฟลเดอร์**
   ```
   sudo useradd --system --home /opt/erp-addon --shell /usr/sbin/nologin erpapp
   sudo mkdir -p /opt/erp-addon
   ```

3. **คัดลอกไฟล์ขึ้นเซิร์ฟเวอร์** ไปที่ `/opt/erp-addon/`: `dist/`, `server/`, `package.json`, `pnpm-lock.yaml`
   แล้วติดตั้งเฉพาะ dependencies ที่ใช้ตอนรัน:
   ```
   cd /opt/erp-addon
   pnpm install --prod
   ```

4. **สร้าง `.env`** จาก `.env.example`
   ```
   sudo cp .env.example /opt/erp-addon/.env
   sudo nano /opt/erp-addon/.env
   sudo chown erpapp:erpapp /opt/erp-addon/.env
   sudo chmod 600 /opt/erp-addon/.env
   ```
   ค่าที่ต้องตรวจ:
   - `DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` (ชุดข้อมูล Training)
   - `DS1_*`, `DS2_*` ใช้เฉพาะเมื่อมีชุดข้อมูลเพิ่ม ถ้าเว้น `NAME` ว่าง ชุดนั้นจะใช้ไม่ได้
   - `HOST=127.0.0.1` ให้ API รับเฉพาะจาก nginx บนเครื่องเดียวกัน
   - `TRUST_PROXY=1` เพราะอยู่หลัง nginx ทำให้ login throttle เห็น IP จริงของผู้ใช้

5. **ใบรับรอง HTTPS (self-signed)** — `nginx-erp-addon.conf` ชี้ไปที่ `/etc/ssl/erp-addon/`
   ```
   sudo mkdir -p /etc/ssl/erp-addon
   sudo openssl req -x509 -nodes -days 825 -newkey rsa:2048 \
     -keyout /etc/ssl/erp-addon/erp-addon.key \
     -out    /etc/ssl/erp-addon/erp-addon.crt \
     -subj "/CN=<SERVER_IP>" -addext "subjectAltName=IP:<SERVER_IP>"
   sudo chmod 600 /etc/ssl/erp-addon/erp-addon.key
   ```
   TODO: ไฟล์ conf เดิมระบุว่าใบรับรองสร้างโดยสคริปต์ `deploy/install` ซึ่งไม่อยู่ในโฟลเดอร์นี้แล้ว
   คำสั่งข้างบนเป็นตัวแทน ตรวจให้ตรงกับที่ใช้จริง

6. **เปิด service**
   ```
   sudo chown -R erpapp:erpapp /opt/erp-addon
   sudo cp deploy/erp-addon.service /etc/systemd/system/
   sudo systemctl daemon-reload
   sudo systemctl enable --now erp-addon
   ```

7. **ตั้งค่า nginx**
   ```
   sudo cp deploy/nginx-erp-addon.conf /etc/nginx/sites-available/erp-addon
   sudo ln -s /etc/nginx/sites-available/erp-addon /etc/nginx/sites-enabled/
   sudo nginx -t && sudo systemctl reload nginx
   ```
   ถ้าใช้ ufw: `sudo ufw allow 8880/tcp`

## ตรวจว่าใช้งานได้

```
curl -s http://127.0.0.1:3001/api/health        # บนเซิร์ฟเวอร์ ได้ {"ok":true,"db":...}
curl -sk https://<SERVER_IP>:8880/api/health   # ผ่าน nginx
```

แล้วเปิด `https://<SERVER_IP>:8880` ในเบราว์เซอร์ (เตือนใบรับรอง self-signed ให้ยอมรับ)
`/api/health` ที่ตอบ `ok:true` แปลว่าเชื่อมต่อฐานข้อมูลได้ ส่วน `/api/mo`, `/api/inout`, `/api/movement`, `/api/incoming` ต้องล็อกอินก่อน

## อัปเดตเวอร์ชัน

```
pnpm build                                  # เครื่องพัฒนา
# คัดลอก dist/ และ server/ ทับบนเซิร์ฟเวอร์ (ถ้า package.json เปลี่ยน ให้ pnpm install --prod ด้วย)
sudo chown -R erpapp:erpapp /opt/erp-addon
sudo systemctl restart erp-addon            # เฉพาะเมื่อแก้ฝั่ง server
```

แก้เฉพาะหน้าเว็บ (`dist/`) ไม่ต้อง restart เพราะ nginx เสิร์ฟไฟล์ใหม่ทันที

## แก้ปัญหา

| อาการ | ตรวจ |
|---|---|
| หน้าเว็บขึ้นแต่เรียก API ไม่ได้ (502) | `systemctl status erp-addon`, `journalctl -u erp-addon -n 50` |
| `/api/health` ขึ้น error | `.env` (host/ผู้ใช้/รหัสผ่าน DB), PostgreSQL อนุญาตเครื่องนี้ใน `pg_hba.conf` หรือไม่ |
| service ไม่ขึ้น: `status=203/EXEC` | พาธ Node ใน `ExecStart` ผิด ตรวจด้วย `which node` |
| เปิดแบบ http แล้วไม่ขึ้น | nginx เด้ง `http://...:8880` ไป https ให้อัตโนมัติ (error_page 497) |
| ล็อกอินแล้วเห็น IP เป็น 127.0.0.1 | ยังไม่ได้ตั้ง `TRUST_PROXY=1` ใน `.env` |

## หมายเหตุด้านความปลอดภัย

- โค้ดฝั่ง server อ่านข้อมูลผ่าน connection แบบ read-only ที่ระดับ PostgreSQL ส่วนการเขียน
  (scan) ใช้ผ่าน `write()` เท่านั้น
- `.env` ต้องเป็น `chmod 600` และเจ้าของคือ `erpapp`
- ถ้าไม่ตั้ง `HOST` Express จะรับทุก interface ที่พอร์ต 3001 ซึ่งไม่ควรเปิดบน production
