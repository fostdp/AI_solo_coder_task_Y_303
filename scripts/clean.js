const fs = require('fs');
const path = require('path');

const filesToClean = [
  './data/bamboo_preservation.db',
  './bamboo_preservation.db'
];

console.log('🧹 清理项目临时文件...\n');

let cleaned = 0;
filesToClean.forEach(file => {
  const filePath = path.join(__dirname, '..', file);
  if (fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
    console.log(`  删除: ${file}`);
    cleaned++;
  }
});

console.log(`\n✅ 清理完成，共删除 ${cleaned} 个文件`);
