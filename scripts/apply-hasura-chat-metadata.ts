import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';

const ADMIN_SECRET = process.env.NHOST_ADMIN_SECRET || (() => { throw new Error('NHOST_ADMIN_SECRET env var is required. Set it before running this script.'); })();
const METADATA_URL = 'https://rqkhnmhhbethgegaowhs.hasura.ap-south-1.nhost.run/v1/metadata';

async function main() {
  console.log('1. Exporting current Hasura metadata...');
  const exportRes = await fetch(METADATA_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-hasura-admin-secret': ADMIN_SECRET,
    },
    body: JSON.stringify({
      type: 'export_metadata',
      version: 2,
      args: {},
    }),
  });

  if (!exportRes.ok) {
    throw new Error(`Export failed: ${exportRes.status} ${await exportRes.text()}`);
  }

  const exportData = await exportRes.json();
  const metadata = exportData.metadata;
  const defaultSource = metadata.sources.find((s: any) => s.name === 'default');
  if (!defaultSource) {
    throw new Error('Default source not found in metadata');
  }

  const tablesDir = path.resolve('nhost/metadata/databases/default/tables');
  const chatTableFiles = [
    'public_chat_conversations.yaml',
    'public_chat_conversation_members.yaml',
    'public_chat_messages.yaml',
    'public_chat_presence_sessions.yaml',
  ];

  console.log('2. Loading table YAML definitions...');
  for (const fileName of chatTableFiles) {
    const filePath = path.join(tablesDir, fileName);
    const content = fs.readFileSync(filePath, 'utf-8');
    const tableDef: any = yaml.load(content);
    const tableName = tableDef.table.name;
    const tableSchema = tableDef.table.schema;

    console.log(` - Processing table: ${tableSchema}.${tableName}`);

    const existingIdx = defaultSource.tables.findIndex(
      (t: any) => t.table.name === tableName && t.table.schema === tableSchema
    );

    if (existingIdx >= 0) {
      defaultSource.tables[existingIdx] = tableDef;
    } else {
      defaultSource.tables.push(tableDef);
    }
  }

  console.log('3. Applying updated metadata to Hasura...');
  const replaceRes = await fetch(METADATA_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-hasura-admin-secret': ADMIN_SECRET,
    },
    body: JSON.stringify({
      type: 'replace_metadata',
      version: 2,
      args: {
        allow_inconsistent_metadata: true,
        metadata: metadata,
      },
    }),
  });

  const replaceData = await replaceRes.json();
  console.log('Replace metadata result:', JSON.stringify(replaceData));

  if (replaceData.is_consistent === false || replaceData.inconsistent_objects?.length > 0) {
    console.warn('Inconsistent objects detected:', replaceData.inconsistent_objects);
  } else {
    console.log('✓ Successfully applied chat metadata with full permissions and relationships!');
  }
}

main().catch((err) => {
  console.error('Failed to apply metadata:', err);
  process.exit(1);
});
