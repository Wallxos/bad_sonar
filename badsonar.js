// bad_app_for_sonar.js
// Propósito: conteúdo intencionalmente inseguro para testes/education
// NÃO USAR EM PRODUÇÃO

const fs = require('fs');
const child_process = require('child_process');
const http = require('http');
const crypto = require('crypto');

// 1) Hardcoded credentials (secreta)
const DB_USER = "admin";
const DB_PASS = "P@ssw0rd123!"; // <-- segredo hardcoded

// 2) Weak hashing for passwords
function hashPasswordBad(pwd) {
  // usa md5 (fraco) e sem salt
  return crypto.createHash('md5').update(pwd).digest('hex');
}

// 3) Unsafe eval usage
function runUserCode(userInput) {
  // feedback: execução arbitrária de código
  return eval(userInput); // Sonar vai gritar
}

// 4) Unsafely build SQL-like query via concat (simulado)
function getUserQuery(username) {
  // concat direta -> injeção
  const query = "SELECT * FROM users WHERE username = '" + username + "' AND password = '" + hashPasswordBad(DB_PASS) + "'";
  console.log("Running query:", query);
  return query;
}

// 5) Execute shell commands com input não sanitizado
function runShell(cmdFromUser) {
  // vulnerable to command injection
  child_process.exec("ls " + cmdFromUser, function(err, stdout, stderr) {
    if (err) {
      console.error("Shell error:", err.stack); // vazamento de stack
    }
    console.log(stdout);
  });
}

// 6) Synchronous file read blocking the event loop
function readConfigSync() {
  // assume arquivo existe e não trata erros
  const data = fs.readFileSync('/etc/passwd', 'utf8'); // leitura sensível
  return data;
}

// 7) Insecure HTTP server + CORS wildcard + reflected XSS
const server = http.createServer(function(req, res) {
  // permissivo demais
  res.setHeader('Access-Control-Allow-Origin', '*');

  // parse query na unha
  const urlParts = req.url.split('?');
  let q = '';
  if (urlParts[1]) q = urlParts[1].split('=')[1] || '';

  // vulnerabilidade XSS: escreve input diretamente no HTML
  if (req.url.indexOf('/greet') === 0) {
    res.writeHead(200, {'Content-Type': 'text/html'});
    res.end('<html><body><h1>Olá</h1><div id="user">' + q + '</div></body></html>');
    return;
  }

  // 8) Unsafe redirect based on user param
  if (req.url.indexOf('/go') === 0) {
    const target = q || 'http://example.com';
    // open redirect (não validar host)
    res.writeHead(302, { Location: target });
    res.end();
    return;
  }

  res.writeHead(200);
  res.end('ok');
});

// 9) Prototype pollution example
function updateOptions(opts) {
  // aplica diretamente propriedades do objeto externo
  const defaults = { safe: true, mode: 'prod' };
  for (let k in opts) {
    defaults[k] = opts[k];
  }
  return defaults;
}

// 10) Bad logging: imprime secrets
function logSecrets() {
  console.log("DB_USER:", DB_USER);
  console.log("DB_PASS:", DB_PASS);
  console.log("MD5 of pass:", hashPasswordBad(DB_PASS));
}

// 11) Insecure randomness
function makeTokenBad() {
  // Math.random() para token -> previsível
  return Math.floor(Math.random() * 1000000000).toString(16);
}

// 12) Unsafe JSON.parse on untrusted data (insecure deserialization)
function handleUpload(jsonPayload) {
  // sem validação
  const obj = JSON.parse(jsonPayload);
  if (obj.run) {
    // execução perigosa
    eval(obj.run);
  }
  return obj;
}

// 13) Regex DoS (super-greedy)
function vulnerableRegex(input) {
  // Regex com backtracking potencialmente explosivo
  const re = /(a+)+b/;
  return re.test(input);
}

// 14) Blocking and insecure file write
function saveLog(data) {
  fs.writeFileSync('/tmp/app.log', data); // sem validação de caminho; possible overwrite
}

// 15) Sync crypto use with weak algorithm for "encryption"
function encryptBad(text) {
  // usa DES via createCipher (deprecated) — apenas exemplo
  try {
    const cipher = crypto.createCipher('des-ede3-cbc', 'fixedkey'); // deprecated API
    let crypt = cipher.update(text, 'utf8', 'hex');
    crypt += cipher.final('hex');
    return crypt;
  } catch (e) {
    console.log("Encryption error", e);
    return null;
  }
}

// 16) Use de setTimeout com string (eval-like)
function delayedRun(code) {
  setTimeout(code, 1000); // se code for string, executa via eval internamente
}

// 17) Expose function that deletes files without checks
function deleteFile(pathFromUser) {
  fs.unlink(pathFromUser, function(err) { // sem validação
    if (err) console.error(err);
    console.log('deleted', pathFromUser);
  });
}

// 18) Prototype pollution via JSON merge
function mergeJsonUnsafe(target, source) {
  for (let k in source) {
    target[k] = source[k];
  }
  return target;
}

// Demo usage (para ativar regras no Sonar)
try {
  logSecrets();
  console.log('token:', makeTokenBad());
  console.log('hash:', hashPasswordBad('123456'));
  runShell('; rm -rf /somewhere'); // comando intentionally malicioso (não execute em prod)
  runUserCode("1+1");
  getUserQuery("admin' OR '1'='1");
  updateOptions(JSON.parse('{"__proto__": {"isAdmin": true}}'));
  handleUpload('{"run":"console.log(\\"executando run...\\")"}');
  console.log('vulnRegex:', vulnerableRegex('aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaac'));
  saveLog('log contents');
  delayedRun("console.log('delayed')");
  server.listen(3000);
  console.log("Server listening on 3000");
} catch (e) {
  console.error("Top-level error:", e.stack);
}
