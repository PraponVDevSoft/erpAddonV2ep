// ธีมตามชุดข้อมูล: ตั้ง data-dataset ที่ <html> แล้ว CSS ใน main.css เปลี่ยนสีตาม
export const applyDataset = (id) => {
  document.documentElement.dataset.dataset = id || 'training'
}
