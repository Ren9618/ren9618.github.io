const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const sharp = require('sharp');

test('a failed conversion stops the build and leaves missing image references intact', async t => {
    const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'portfolio-webp-'));
    t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
    const images = path.join(cwd, 'assets/images');
    fs.mkdirSync(images, { recursive: true });
    fs.writeFileSync(path.join(images, 'broken.png'), 'not an image');
    await sharp({ create: { width: 1, height: 1, channels: 3, background: 'white' } })
        .png().toFile(path.join(images, 'good.png'));
    const page = path.join(cwd, 'index.html');
    const html = '<img src="assets/images/broken.png"><img src="assets/images/good.png?v=1">';
    fs.writeFileSync(page, html);
    const run = script => spawnSync(process.execPath, [path.join(__dirname, script)], { cwd, encoding: 'utf8' });
    const convert = run('convert-webp.js');
    assert.equal(convert.status, 1);
    assert.match(convert.stderr, /broken\.png/);
    assert.equal(fs.existsSync(path.join(images, 'good.webp')), true);
    assert.equal(run('replace-webp-refs.js').status, 0);
    assert.equal(fs.readFileSync(page, 'utf8'), html.replace('good.png', 'good.webp'));
    fs.writeFileSync(path.join(images, 'broken.webp'), '');
    assert.equal(run('replace-webp-refs.js').status, 0);
    assert.equal(fs.readFileSync(page, 'utf8'), html.replace('good.png', 'good.webp'));
});
