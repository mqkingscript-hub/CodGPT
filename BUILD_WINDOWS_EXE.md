# របៀបដំឡើង CodGPT ជាកម្មវិធីលើ Windows PC / Build Windows `.exe`

## ជម្រើសទី ១ — ប្រើបានភ្លាមៗ (មិនបាច់ Build)
CodGPT បានបើកមុខងារ **Desktop App (PWA)** រួចជាស្រេច៖
1. បើកតំណ CodGPT នៅក្នុង **Google Chrome** ឬ **Microsoft Edge**។
2. ចុចប៊ូតុង **ដំឡើងលើ PC / Install App** នៅខាងលើស្តាំ (ឬរូប Install នៅលើរបារអាសយដ្ឋាន)។
3. CodGPT នឹងដំឡើងជាកម្មវិធីដាច់ដោយឡែកលើ Windows ដោយមាន **Desktop icon** និង **Taskbar icon**។

---

## ជម្រើសទី ២ — Build ឯកសារ `.exe` ផ្ទាល់ខ្លួនលើ Windows PC
ប្រសិនបើបងចង់បានឯកសារ `CodGPT Setup.exe` និង `CodGPT-Portable.exe`៖

1. **ទាញយកគម្រោង** (Export / Push ទៅ GitHub ឬ Download ZIP) មកកាន់កុំព្យូទ័រ Windows។
2. ដំឡើង **Node.js 22 LTS** ពី [nodejs.org](https://nodejs.org)។
3. បើក **Terminal / PowerShell** នៅក្នុង folder គម្រោង រួចដំណើរការតាមលំដាប់៖
   ```powershell
   npm install
   npm run build
   npm install --no-save electron electron-builder
   npx electron-builder --win --config electron-builder.yml
   ```
4. ឯកសារ `.exe` នឹងបង្កើតនៅក្នុង folder `release/`៖
   - `release/CodGPT Setup x.x.x.exe` (Installer)
   - `release/CodGPT-Portable.exe` (បើកប្រើផ្ទាល់មិនបាច់ដំឡើង)

5. **កំណត់ `GEMINI_API_KEY` ពេលប្រើជា `.exe` លើ PC**៖
   បង្កើតឯកសារ `.env` ឬកំណត់ Windows Environment Variable ឈ្មោះ `GEMINI_API_KEY` មុនពេលបើក CodGPT។

---

## ជម្រើសទី ៣ — Build ឯកសារ `.exe` ដោយស្វ័យប្រវត្តិលើ GitHub Actions
គម្រោងនេះមានឯកសារ `.github/workflows/build-windows-exe.yml` រួចហើយ៖
1. Push គម្រោងនេះទៅ GitHub។
2. ចូលទៅ **Actions → Build Windows EXE → Run workflow**។
3. រង់ចាំប៉ុន្មាននាទី រួចទាញយក **CodGPT-Windows-EXE** (`.exe`) ពី **Artifacts**។
