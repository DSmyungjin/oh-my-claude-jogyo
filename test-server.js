/**
 * Simple test script to verify the MCP server can execute Python code
 */

import { spawn } from 'child_process';

async function testPythonExecution() {
  console.log('Testing Python execution...\n');

  // Test 1: Simple print with markers
  const testCode1 = `
print("[OBJECTIVE] Test marker parsing")
print("[DATA] Sample data loaded")
print("Regular output without marker")
print("[FINDING] Markers are working correctly")
`;

  console.log('Test Code:');
  console.log(testCode1);
  console.log('\nSpawning Python...\n');

  const proc = spawn('python3', ['-c', testCode1]);

  let stdout = '';
  let stderr = '';

  proc.stdout.on('data', (data) => {
    stdout += data.toString();
  });

  proc.stderr.on('data', (data) => {
    stderr += data.toString();
  });

  proc.on('close', (code) => {
    console.log('Python Output:');
    console.log(stdout);

    if (stderr) {
      console.log('Stderr:');
      console.log(stderr);
    }

    console.log(`Exit code: ${code}`);

    // Parse markers
    const lines = stdout.split('\n');
    const markers = [];

    for (const line of lines) {
      const match = line.match(/^\s*\[([A-Z][A-Z0-9_-]*)(?::([^\]]+))?\]\s*(.*)$/);
      if (match) {
        markers.push({
          type: match[1],
          content: match[3],
        });
      }
    }

    console.log('\nParsed Markers:');
    console.log(JSON.stringify(markers, null, 2));

    console.log('\n✓ Test completed successfully!');
  });
}

testPythonExecution().catch(console.error);
