const vscode = require('vscode');
const https = require('https');

/**
 * Fetch remaining credits from OpenRouter.
 * @param {string} apiKey OpenRouter API key (sk-...)
 * @returns {Promise<string>} A string like "Credits: 123.45"
 */
function fetchCredits(apiKey) {
    return new Promise((resolve, reject) => {
        const options = {
            hostname: 'openrouter.ai',
            path: '/api/v1/credits',
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${apiKey}`,
                'Accept': 'application/json'
            }
        };
        const req = https.request(options, (res) => {
            let data = '';
            res.on('data', (chunk) => data += chunk);
            res.on('end', () => {
                try {
                    const json = JSON.parse(data);
                    console.log(json)
                    // Assume response contains {credits: number}
                    const credits = json.data.total_credits
                    const display = credits !== undefined ? (credits-json.data.total_usage) : 'N/A';
                    resolve(`$${display.toFixed(2)}`);
                } catch (e) {
                    reject(e);
                }
            });
        });
        req.on('error', reject);
        req.end();
    });
}

/**
 * Update the status bar item with the latest credit info.
 * @param {vscode.StatusBarItem} item
 */
async function updateStatusBar(item) {
    const config = vscode.workspace.getConfiguration('openrouter');
    const apiKey = config.get('apiKey');
    if (!apiKey) {
        item.text = 'OpenRouter: No API key';
        return;
    }
    try {
        const text = await fetchCredits(apiKey);
        item.text = text;
    } catch (e) {
        item.text = 'OpenRouter: error';
        console.error('Failed to fetch credits', e);
    }
}

/**
 * Prompt the user for an API key and store it in settings.
 */
async function setApiKey() {
    const apiKey = await vscode.window.showInputBox({
        prompt: 'Enter your OpenRouter API token (sk-...)',
        ignoreFocusOut: true,
        password: true
    });
    if (apiKey !== undefined) {
        const config = vscode.workspace.getConfiguration('openrouter');
        await config.update('apiKey', apiKey, vscode.ConfigurationTarget.Global);
        vscode.window.showInformationMessage('OpenRouter API token saved.');
    }
}

/**
 * @param {vscode.ExtensionContext} context
 */
function activate(context) {
    const statusBarItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 100);
    statusBarItem.command = 'openrouter.setToken'; // clicking opens the token prompt
    context.subscriptions.push(statusBarItem);
    context.subscriptions.push(vscode.commands.registerCommand('openrouter.setToken', setApiKey));

    // Initial update
    updateStatusBar(statusBarItem);
    statusBarItem.show();

    // Refresh every X minute (configurable)
    const config = vscode.workspace.getConfiguration('openrouter');
    const minutes = config.get('refreshInterval', 1);
    const interval = setInterval(() => updateStatusBar(statusBarItem), minutes * 60 * 1000);
    context.subscriptions.push({ dispose: () => clearInterval(interval) });
}

function deactivate() {}

module.exports = {
    activate,
    deactivate
};
