/**
 * ============================================================================
 * Computer Adventure — Google Apps Script Web App
 * ----------------------------------------------------------------------------
 * เกมนี้ทำงานฝั่งเบราว์เซอร์ทั้งหมด ไม่ต้องใช้ฐานข้อมูลหรือ API ภายนอก
 * Apps Script ทำหน้าที่เพียงเสิร์ฟไฟล์ game.html (ไฟล์เดียวที่ฝังทุกอย่างแล้ว)
 *
 * วิธี deploy
 *   1. สร้างโปรเจกต์ใหม่ที่ https://script.google.com
 *   2. วางไฟล์นี้เป็น Code.gs
 *   3. สร้างไฟล์ HTML ชื่อ game (ไม่ต้องพิมพ์ .html) แล้ววางเนื้อหาจาก gas/game.html
 *   4. Deploy > New deployment > Web app
 *        Execute as: Me
 *        Who has access: Anyone (หรือตามนโยบายโรงเรียน)
 *   5. คัดลอก URL /exec ไปแชร์ใน Google Classroom หรือฝังใน Google Sites
 *
 * หมายเหตุ: ถ้าฝังใน Google Sites ให้ใช้ URL /exec โดยตรง ระบบจะอนุญาต iframe
 * ผ่าน XFrameOptionsMode.ALLOWALL ด้านล่าง
 * ============================================================================
 */

/**
 * เสิร์ฟหน้าเกม
 * @param {GoogleAppsScript.Events.DoGet} e
 * @return {GoogleAppsScript.HTML.HtmlOutput}
 */
function doGet(e) {
  return HtmlService.createHtmlOutputFromFile('game')
    .setTitle('Computer Adventure — เกมเรียนรู้คอมพิวเตอร์')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover')
    .addMetaTag('color-scheme', 'dark light')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/**
 * รองรับการโพสต์กลับมาโดยไม่ทำให้เกิด error (ไม่ได้ใช้ข้อมูลจากเซิร์ฟเวอร์)
 * @param {GoogleAppsScript.Events.DoPost} e
 * @return {GoogleAppsScript.HTML.HtmlOutput}
 */
function doPost(e) {
  return doGet(e);
}
