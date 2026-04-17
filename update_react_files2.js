import fs from 'fs';
import path from 'path';

function walkDir(dir, callback) {
  fs.readdirSync(dir).forEach(f => {
    let dirPath = path.join(dir, f);
    let isDirectory = fs.statSync(dirPath).isDirectory();
    isDirectory ? 
      walkDir(dirPath, callback) : callback(path.join(dir, f));
  });
}

walkDir('./src', function(filePath) {
  if (!filePath.endsWith('.js') && !filePath.endsWith('.jsx')) return;
  
  let content = fs.readFileSync(filePath, 'utf8');
  let original = content;
  
  // Replace direct filter usage
  content = content.replace(/created_by:\s*currentUser\s*\.?\??\s*email/g, 'user_id: currentUser.id');
  content = content.replace(/created_by:\s*currentUser\?.email/g, 'user_id: currentUser?.id');
  content = content.replace(/created_by:\s*user\.email/g, 'user_id: user.id');
  
  // Replace created_by used as a field access e.g., trade.created_by
  content = content.replace(/\.created_by/g, '.user_id');
  
  // Remove string versions but keep them if they are part of comments. Let's just blindly replace string usages for database columns:
  content = content.replace(/'created_by'/g, "'user_id'");
  content = content.replace(/"created_by"/g, '"user_id"');

  if (content !== original) {
    fs.writeFileSync(filePath, content);
    console.log('Updated:', filePath);
  }
});
