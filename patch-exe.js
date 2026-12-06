// Gives "Chat Buddy.exe" its own icon and version info (so Task Manager shows "Chat Buddy", not "Electron").
const fs = require('fs'), path = require('path'), ResEdit = require('resedit');
const exePath = path.join(__dirname, 'dist', 'win-unpacked', 'Chat Buddy.exe');
const exe = ResEdit.NtExecutable.from(fs.readFileSync(exePath));
const res = ResEdit.NtExecutableResource.from(exe);

const icon = ResEdit.Data.IconFile.from(fs.readFileSync(path.join(__dirname, 'build', 'icon.ico')));
const groups = ResEdit.Resource.IconGroupEntry.fromEntries(res.entries);
const gid = groups.length ? groups[0].id : 101, glang = groups.length ? groups[0].lang : 1033;
ResEdit.Resource.IconGroupEntry.replaceIconsForResource(res.entries, gid, glang, icon.icons.map(i => i.data));

const vis = ResEdit.Resource.VersionInfo.fromEntries(res.entries);
const vi = vis[0] || ResEdit.Resource.VersionInfo.createEmpty();
const langs = vis.length ? vi.getAllLanguagesForStringValues() : [{ lang: 1033, codepage: 1200 }];
for (const l of langs) vi.setStringValues(l, {
  FileDescription: 'Chat Buddy', ProductName: 'Chat Buddy', CompanyName: 'Chat Buddy', InternalName: 'Chat Buddy',
  OriginalFilename: 'Chat Buddy.exe', LegalCopyright: 'Chat Buddy', FileVersion: '1.0.0', ProductVersion: '1.0.0'
});
vi.setFileVersion(1, 0, 0, 0); vi.setProductVersion(1, 0, 0, 0);
vi.outputToResourceEntries(res.entries);
res.outputResource(exe);
fs.writeFileSync(exePath, Buffer.from(exe.generate()));
console.log('Patched', exePath);
