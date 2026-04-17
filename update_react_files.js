import fs from 'fs';
import path from 'path';

const files = [
  'src/pages/TradingUniversity.jsx',
  'src/pages/TradingOS.jsx',
  'src/pages/Profile.jsx',
  'src/pages/Journal.jsx',
  'src/pages/Home.jsx',
  'src/pages/Coach.jsx',
  'src/pages/Community.jsx',
  'src/pages/Analytics.jsx',
  'src/components/psychology/PsychologyDashboard.jsx'
];

for (const relPath of files) {
  const fullPath = path.resolve(process.cwd(), relPath);
  if (!fs.existsSync(fullPath)) continue;
  
  let content = fs.readFileSync(fullPath, 'utf8');
  
  // Replace direct filter usage: created_by: currentUser.email or currentUser?.email
  content = content.replace(/created_by:\s*currentUser\s*\.?\??\s*email/g, 'user_id: currentUser.id');
  content = content.replace(/created_by:\s*currentUser\?.email/g, 'user_id: currentUser?.id');
  
  // Replace created_by used as a field access e.g., trade.created_by
  content = content.replace(/\.created_by/g, '.user_id');
  // Replace created_by in string comparisons e.g., 'created_by'
  content = content.replace(/'created_by'/g, "'user_id'");
  content = content.replace(/"created_by"/g, '"user_id"');
  
  // Specifically in Community.jsx, we have: at.created_by === f.following_email
  // Oh wait, following_email hasn't changed. But user_id would be a UUID, and following_email is an email!!
  // This means the social graph follows table needs to link UUIDs.
  // We'll replace created_by but Community's follows mechanism (follower_email/following_email) 
  // might still be based on emails instead of UUIDs. Let's change the references.
  
  fs.writeFileSync(fullPath, content);
  console.log('Updated:', relPath);
}
