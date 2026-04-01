const fs = require('fs');
const path = require('path');

const htmlContent = fs.readFileSync('index.html', 'utf8');

const styleRegex = /<style>([\s\S]*?)<\/style>/i;
const scriptRegex = /<script>([\s\S]*?)<\/script>/gi;

const styleMatch = htmlContent.match(styleRegex);
let cssContent = '';
if (styleMatch) {
    cssContent = styleMatch[1].trim();
}

let allScripts = [];
let match;
while ((match = scriptRegex.exec(htmlContent)) !== null) {
    allScripts.push({
        fullMatch: match[0],
        content: match[1]
    });
}
// The first script might be the tailwind config
// The second script is likely the main logic
let mainScriptObj = allScripts.find(s => s.content.includes('class Grammar'));

let mainScriptContent = '';
if (mainScriptObj) {
    mainScriptContent = mainScriptObj.content.trim();
} else if (allScripts.length > 1) {
    mainScriptContent = allScripts[allScripts.length - 1].content.trim();
    mainScriptObj = allScripts[allScripts.length - 1];
} else if (allScripts.length === 1) {
    mainScriptContent = allScripts[0].content.trim();
    mainScriptObj = allScripts[0];
}

let newHtmlContent = htmlContent.replace(styleRegex, '<link rel="stylesheet" href="style.css">');
if (mainScriptObj) {
    newHtmlContent = newHtmlContent.replace(mainScriptObj.fullMatch, '<script src="script.js"></script>');
}

if (!fs.existsSync('cfg-to-cnf')) {
    fs.mkdirSync('cfg-to-cnf');
}

fs.writeFileSync('cfg-to-cnf/index.html', newHtmlContent);
fs.writeFileSync('cfg-to-cnf/style.css', cssContent);
fs.writeFileSync('cfg-to-cnf/script.js', mainScriptContent);
console.log("Done splitting.");
