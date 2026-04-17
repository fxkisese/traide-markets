import fs from 'fs';
const file = 'supabase-schema.sql';
let content = fs.readFileSync(file, 'utf8');

// Replace column declaration
content = content.replace(/created_by TEXT NOT NULL,/g, 'user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,');
content = content.replace(/created_by TEXT,/g, 'user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,');

// Replace RLS usage
content = content.replace(/created_by = auth\.jwt\(\)->>''email''/g, 'user_id = auth.uid()');

// Write back
fs.writeFileSync(file, content);
console.log('Update complete');
