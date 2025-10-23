// app.js (sửa hoàn chỉnh) — B1: quy đồng toàn bộ; B2: nhân từng tử rồi mở ngoặc, hiển thị đã nhân
// Yêu cầu: math.js đã được load trong index.html

// ---------- helpers ----------
function gcd(a,b){a=Math.abs(a);b=Math.abs(b);while(b){let t=a%b;a=b;b=t;}return a;}
function lcm(a,b){if(a===0||b===0) return 0; return Math.abs(a*b)/gcd(a,b);}
function tidy(s){return String(s||"").trim();}
function prettyMul(expr){ return expr.replace(/\*/g,"·"); }

// Thêm * cho các nhân ẩn
function addImplicitMultiplication(expr){
  return expr
    .replace(/(\d)(?=\()/g,"$1*")
    .replace(/([a-zA-Z])(?=\()/g,"$1*")
    .replace(/(\))(?=[a-zA-Z0-9(])/g,"$1*")
    .replace(/(\d)(?=[a-zA-Z])/g,"$1*");
}

// Tìm mẫu số nguyên dương
function findDenominators(s){
  const re=/\/\s*(\d+)/g; let m, res=[]; while((m=re.exec(s))!==null){ res.push(parseInt(m[1],10)); } return res;
}

// Gom các hạng tử có dấu (+/-) thành list {node, sign}
function collectSignedTerms(node, sign=1, list=[]){
  if(node.type === 'OperatorNode' && (node.op === '+' || node.op === '-')){
    collectSignedTerms(node.args[0], sign, list);
    if(node.op === '+') collectSignedTerms(node.args[1], sign, list);
    else collectSignedTerms(node.args[1], -sign, list);
  } else {
    list.push({node: node, sign: sign});
  }
  return list;
}

// Kiểm tra node "đơn" (không cần ngoặc khi nhân): SymbolNode, ConstantNode, hoặc simple multiply num*sym
function isSimpleNode(node){
  if(node.type === 'SymbolNode' || node.type === 'ConstantNode') return true;
  if(node.type === 'OperatorNode' && node.op === '*'){
    const a=node.args[0], b=node.args[1];
    const okA=(a.type==='ConstantNode' || a.type==='SymbolNode');
    const okB=(b.type==='ConstantNode' || b.type==='SymbolNode');
    return okA && okB;
  }
  return false;
}

// Convert node to string safely
function nodeToString(node){ return node.toString(); }

// Clean display: remove +0, 0x, tidy spaces
function cleanDisplay(s){
  return s.replace(/\b0x\b/g,"").replace(/\+\s*0\b/g,"").replace(/\-\s*0\b/g,"").replace(/\s+/g,' ').trim();
}
function fixDoubleMinus(s){ return s.replace(/-\s*-\s*([0-9(])/g,"- (-$1)"); }
function fmtNumberVal(v){ try{ const f=math.fraction(v); if(f.d===1) return `${f.s*f.n}`; return `${f.s*f.n}/${f.d}`; }catch(e){ return String(v); }}

// tạo biểu thức dạng monomial chuẩn sư phạm: (-54x) hoặc 54x hoặc x
function coeffMonomial(a){
  const f = math.fraction(a);
  const num = f.s * f.n, den = f.d;
  if(num === 0) return '0';
  if(den === 1){
    if(num === 1) return 'x';
    if(num === -1) return '(-x)';
    if(num < 0) return `(-${Math.abs(num)}x)`;
    return `${num}x`;
  } else {
    const frac = `${Math.abs(num)}/${den}`;
    return num < 0 ? `(-${frac}x)` : `${frac}x`;
  }
}

// ---------- chức năng khai triển & nhân từng tử ----------

// multiplyAndExpandTerm(nodeOrString, multiplier) -> trả về chuỗi đã nhân và mở ngoặc (ví dụ "8*x - 4")
function multiplyAndExpandTerm(nodeOrStr, multiplier){
  const exprStr = (typeof nodeOrStr === 'string') ? `${multiplier}*(${nodeOrStr})` : `${multiplier}*(${nodeOrStr.toString()})`;
  // Dùng math.simplify để phân phối multiplier và rút gọn biểu thức từng hạng (mục tiêu là hiển thị đã nhân)
  try{
    const simplified = math.simplify(exprStr).toString();
    return simplified;
  }catch(e){
    // fallback: trả chuỗi nguyên thủy
    return exprStr;
  }
}

// Hàm xây dựng B1: quy đồng toàn bộ các hạng tử về mẫu L
function buildQuyDongToanBo(sideStr, L){
  const parsed = math.parse(sideStr);
  const terms = collectSignedTerms(parsed, 1, []);
  const parts = [];

  terms.forEach((t, idx)=>{
    const node = t.node;
    const sign = t.sign;
    let partStr = "";

    if(node.type === 'OperatorNode' && node.op === '/'){
      const numeratorNode = node.args[0];
      const denomNode = node.args[1];
      const denInt = parseInt(denomNode.toString(), 10);
      const k = Math.round(L / denInt);
      const numerNeedsParen = !isSimpleNode(numeratorNode);
      const numerStr = nodeToString(numeratorNode);
      partStr = numerNeedsParen ? `(${numerStr})*${k}/${L}` : `${numerStr}*${k}/${L}`;
    } else {
      // non-fraction -> nhân L/L
      const needsParen = !isSimpleNode(node);
      const termStr = nodeToString(node);
      partStr = needsParen ? `(${termStr})*${L}/${L}` : `${termStr}*${L}/${L}`;
    }

    // gắn dấu
    if(parts.length === 0) partStr = (sign === -1) ? `- ${partStr}` : `${partStr}`;
    else partStr = (sign === -1) ? `- ${partStr}` : `+ ${partStr}`;

    parts.push(partStr);
  });

  return parts.join(' ').replace(/\s+/g,' ').trim();
}

// Hàm phân tích các hạng tử và nhân từng hạng tử theo yêu cầu B2 (không để dạng L*(...))
function expandEachTermAndMultiply(sideStr, L){
  const parsed = math.parse(sideStr);
  const terms = collectSignedTerms(parsed, 1, []);
  const pieces = terms.map(t => {
    const node = t.node;
    const sgn = t.sign;
    let expanded;
    if(node.type === 'OperatorNode' && node.op === '/'){
      const numeratorNode = node.args[0];
      const denomNode = node.args[1];
      const denInt = parseInt(denomNode.toString(),10);
      const k = Math.round(L / denInt);
      expanded = multiplyAndExpandTerm(numeratorNode, k); // expanded string
    } else {
      // non-fraction term: multiply by L
      expanded = multiplyAndExpandTerm(node, L);
    }
    return { sign: sgn, str: expanded };
  });

  // ghép với dấu, KHÔNG rút gọn across pieces
  let s = "";
  pieces.forEach((p, i) => {
    const part = p.str;
    if(i === 0){
      s += (p.sign === -1 ? `-${part}` : `${part}`);
    } else {
      s += (p.sign === -1 ? ` - ${part}` : ` + ${part}`);
    }
  });
  return s;
}

// ---------- dạng tuyến tính hiển thị sư phạm: Ax + B ----------
// sử dụng để hiển thị B3 (sau khi B2 đã mở ngoặc)
function linearStringFromExpr(expr){
  // expr là chuỗi biểu thức đã được math.simplify có thể evaluate
  const v0 = math.evaluate(expr, {x:0});
  const v1 = math.evaluate(expr, {x:1});
  const a = math.fraction(math.subtract(v1, v0));
  const b = math.fraction(v0);
  const aNum = a.s * a.n, aDen = a.d;
  const bNum = b.s * b.n, bDen = b.d;
  let parts = [];
  if(Math.abs(aNum) !== 0){
    if(aDen === 1){
      if(aNum === 1) parts.push('x');
      else if(aNum === -1) parts.push('(-x)');
      else if(aNum < 0) parts.push(`(-${Math.abs(aNum)}x)`);
      else parts.push(`${aNum}x`);
    } else {
      const frac = `${Math.abs(aNum)}/${aDen}`;
      parts.push(aNum < 0 ? `(-${frac}x)` : `${frac}x`);
    }
  }
  if(Math.abs(bNum) !== 0){
    const bStr = (bDen === 1) ? `${Math.abs(bNum)}` : `${Math.abs(bNum)}/${bDen}`;
    if(parts.length > 0) parts.push(bNum > 0 ? ` + ${bStr}` : ` - ${bStr}`);
    else parts.push(bNum > 0 ? `${bStr}` : `-${bStr}`);
  }
  return parts.length ? parts.join('') : '0';
}

// ---------- UI & logic từng bước ----------
let allSteps = [];
let currentIndex = 0;

function showNext(){
  const out=document.getElementById("steps");
  if(currentIndex < allSteps.length){
    out.innerHTML += (out.innerHTML ? "\n\n" : "") + allSteps[currentIndex];
    currentIndex++;
  }
  if(currentIndex >= allSteps.length){
    document.getElementById("nextStep").style.display = "none";
    document.getElementById("showAll").style.display = "none";
  }
}
function showAll(){ const out=document.getElementById("steps"); out.innerHTML = allSteps.join("\n\n"); currentIndex = allSteps.length; document.getElementById("nextStep").style.display="none"; document.getElementById("showAll").style.display="none"; }
document.getElementById("nextStep").addEventListener("click", showNext);
document.getElementById("showAll").addEventListener("click", showAll);

document.getElementById("solveButton").addEventListener("click", function(){
  const raw = tidy(document.getElementById("equation").value || "");
  const outDiv = document.getElementById("steps");
  outDiv.innerHTML = "";
  allSteps = [];
  currentIndex = 0;
  document.getElementById("nextStep").style.display="none";
  document.getElementById("showAll").style.display="none";

  if(!raw || raw.indexOf('=') === -1){
    outDiv.innerHTML = "<p style='color:red'>Vui lòng nhập phương trình có dấu '='</p>";
    return;
  }

  try{
    const expr = addImplicitMultiplication(raw);
    const parts = expr.split('=');
    const lhs = parts[0].trim();
    const rhs = parts.slice(1).join('=').trim();

    // tìm LCM mẫu
    const dens = findDenominators(lhs).concat(findDenominators(rhs));
    let L = 1; if(dens.length > 0){ dens.forEach(d => { L = lcm(L, d); }); if(L === 0) L = 1; }
    const hasFraction = dens.length > 0;

    if(hasFraction){
      // B1: Quy đồng toàn bộ hạng tử về mẫu L
      const b1L = buildQuyDongToanBo(lhs, L);
      const b1R = buildQuyDongToanBo(rhs, L);
      allSteps.push(`B1: Quy đồng:\n\t${prettyMul(cleanDisplay(b1L))} = ${prettyMul(cleanDisplay(b1R))}`);

      // B2: Khử mẫu bằng cách nhân từng hạng tử rồi mở ngoặc — hiển thị đã nhân (không ghi "20*(...)")
      const leftExpanded = expandEachTermAndMultiply(lhs, L);
      const rightExpanded = expandEachTermAndMultiply(rhs, L);
      allSteps.push(`B2: Khử mẫu:\n\t${prettyMul(cleanDisplay(leftExpanded))} = ${prettyMul(cleanDisplay(rightExpanded))}`);

      // B3: Phá ngoặc và thu gọn (sử dụng linearStringFromExpr để hiện dạng Ax + B)
      const leftSimpl = math.simplify(leftExpanded).toString();
      const rightSimpl = math.simplify(rightExpanded).toString();
      const leftLinear = linearStringFromExpr(leftExpanded);
      const rightLinear = linearStringFromExpr(rightExpanded);
      allSteps.push(`B3: Phá ngoặc và thu gọn:\n\t${prettyMul(cleanDisplay(leftLinear))} = ${prettyMul(cleanDisplay(rightLinear))}`);

      // B4: Chuyển vế (hiển thị với đơn thức chuẩn)
      const aL = Number(math.derivative(leftSimpl, 'x').evaluate({x:0}));
      const bL = Number(math.evaluate(leftSimpl, {x:0}));
      const aR = Number(math.derivative(rightSimpl, 'x').evaluate({x:0}));
      const bR = Number(math.evaluate(rightSimpl, {x:0}));

      const leftMon = coeffMonomial(aL);
      const rightMon = coeffMonomial(aR);
      const rhsExpr = `${fmtNumberVal(bR)} - ${fmtNumberVal(bL)}`;
      let b4;
      if(aR === 0){
        b4 = `${leftMon} = ${rhsExpr}`;
      } else {
        b4 = `${leftMon} - (${rightMon}) = ${rhsExpr}`;
      }
      b4 = fixDoubleMinus(b4);
      allSteps.push(`B4: Chuyển vế:\n\t${prettyMul(cleanDisplay(b4))}`);

      // B5: Rút gọn & kết luận/giải
      const aTot = aL - aR;
      const bTot = bR - bL;
      if(Number(aTot) === 0){
        if(Number(bTot) === 0){
          allSteps.push(`B5: Kết luận:\n\tHệ số x = 0 và hằng số = 0 ⇒ Vô số nghiệm (x ∈ ℝ).`);
        } else {
          allSteps.push(`B5: Kết luận:\n\tHệ số x = 0 nhưng hằng số ≠ 0 ⇒ Vô nghiệm.`);
        }
      } else {
        allSteps.push(`B5: Rút gọn:\n\t${fmtNumberVal(aTot)}x = ${fmtNumberVal(bTot)}`);
        const xVal = math.fraction(bTot, aTot);
        const xStr = (xVal && typeof xVal === 'object' && xVal.d) ? (xVal.d === 1 ? `${xVal.s * xVal.n}` : `${xVal.s * xVal.n}/${xVal.d}`) : String(xVal);
        allSteps.push(`B6: Giải tìm x:\n\tx = ${xStr}`);
      }
    } else {
      // Không có mẫu -> Khai triển và thu gọn hai vế (B1), sau đó chuyển vế (B2)... tương tự
      const leftSimpl = math.simplify(lhs).toString();
      const rightSimpl = math.simplify(rhs).toString();
      const leftLinear = linearStringFromExpr(lhs);
      const rightLinear = linearStringFromExpr(rhs);
      allSteps.push(`B1: Khai triển và thu gọn hai vế:\n\t${prettyMul(cleanDisplay(leftLinear))} = ${prettyMul(cleanDisplay(rightLinear))}`);

      const aL = Number(math.derivative(leftSimpl, 'x').evaluate({x:0}));
      const bL = Number(math.evaluate(leftSimpl, {x:0}));
      const aR = Number(math.derivative(rightSimpl, 'x').evaluate({x:0}));
      const bR = Number(math.evaluate(rightSimpl, {x:0}));

      const leftMon = coeffMonomial(aL);
      const rightMon = coeffMonomial(aR);
      const rhsExpr = `${fmtNumberVal(bR)} - ${fmtNumberVal(bL)}`;
      let b2;
      if(aR === 0) b2 = `${leftMon} = ${rhsExpr}`;
      else b2 = `${leftMon} - (${rightMon}) = ${rhsExpr}`;
      b2 = fixDoubleMinus(b2);
      allSteps.push(`B2: Chuyển vế:\n\t${prettyMul(cleanDisplay(b2))}`);

      const aTot = aL - aR;
      const bTot = bR - bL;
      if(Number(aTot) === 0){
        if(Number(bTot) === 0) allSteps.push(`B3: Kết luận:\n\tHệ số x = 0 và hằng số = 0 ⇒ Vô số nghiệm (x ∈ ℝ).`);
        else allSteps.push(`B3: Kết luận:\n\tHệ số x = 0 nhưng hằng số ≠ 0 ⇒ Vô nghiệm.`);
      } else {
        allSteps.push(`B3: Rút gọn:\n\t${fmtNumberVal(aTot)}x = ${fmtNumberVal(bTot)}`);
        const xVal = math.fraction(bTot, aTot);
        const xStr = (xVal && typeof xVal === 'object' && xVal.d) ? (xVal.d === 1 ? `${xVal.s * xVal.n}` : `${xVal.s * xVal.n}/${xVal.d}`) : String(xVal);
        allSteps.push(`B4: Giải tìm x:\n\tx = ${xStr}`);
      }
    }

    // cleanup final: remove +0 or 0x leftovers
    allSteps = allSteps.map(s => s.replace(/\+\s*0\b/g,"").replace(/\b0x\b/g,"").replace(/\s+/g,' ').trim());

    document.getElementById("steps").innerText = "👉 Bấm 'Hiện bước kế tiếp' để bắt đầu xem lời giải.";
    document.getElementById("nextStep").style.display = "inline-block";
    document.getElementById("showAll").style.display = "inline-block";
    currentIndex = 0;
  } catch(err){
    document.getElementById("steps").innerHTML = `<p style="color:red">Lỗi: ${err && err.message ? err.message : err}</p>`;
    document.getElementById("nextStep").style.display = "none";
    document.getElementById("showAll").style.display = "none";
  }
});

// clear
document.getElementById("clearButton").addEventListener("click", function(){
  document.getElementById("equation").value = "";
  document.getElementById("steps").innerHTML = "";
  document.getElementById("nextStep").style.display = "none";
  document.getElementById("showAll").style.display = "none";
  allSteps = []; currentIndex = 0;
});
