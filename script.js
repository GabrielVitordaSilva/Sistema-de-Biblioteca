// ==============================
// Biblioteca Digital Escolar v5.1
// - Máx. 2 renovações
// - Bloqueio de empréstimo se usuário tiver atraso ou taxas pendentes
// - Informações de taxas exibidas no ato do empréstimo
// - Modal de edição completo (reativar extraviado)
// - Relatórios: remover seed, adicionar Extravios; botões corrigidos
// ==============================

class App {
  constructor() {
    this.K = {
      BOOKS: 'lib_books_v5_1',
      USERS: 'lib_users_v5_1',
      SESSION: 'lib_session_v5_1',
      THEME: 'lib_theme_v5_1',
      FEES:  'lib_fees_v5_1',
    };
    this.CFG = {
      LOAN_DAYS: 15,
      RENEW_DAYS: 15,
      MAX_RENEWALS: 2,
      LATE_FEE_PER_DAY: 1.50,    // R$ por dia de atraso
      LOST_FEE: 120.00,          // R$ taxa de extravio
    };

    this.books = this._read(this.K.BOOKS, []);
    this.users = this._read(this.K.USERS, []);
    this.fees  = this._read(this.K.FEES , []);
    this.currentUser = this._read(this.K.SESSION, null);

    if (this.users.length === 0) this._seed();
    this._bind();
    this._applyRegisterRoleRules();
    this._initTheme();
    this._checkAuth();
  }

  // ---------- Storage ----------
  _read(k, fb){ try { return JSON.parse(localStorage.getItem(k)) ?? fb; } catch { return fb; } }
  _write(k, v){ localStorage.setItem(k, JSON.stringify(v)); }
  _uuid(){ return Math.random().toString(36).slice(2) + Date.now().toString(36); }
  _persist(){ this._write(this.K.BOOKS,this.books); this._write(this.K.USERS,this.users); this._write(this.K.FEES,this.fees); if(this.currentUser) this._write(this.K.SESSION,this.currentUser); }

  // ---------- Utils ----------
  _BRL(n){ return new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(n); }
  _addDays(dateISO, days){ const d=new Date(dateISO); d.setDate(d.getDate()+days); return d.toISOString(); }
  _todayISO(){ const d=new Date(); d.setHours(0,0,0,0); return d.toISOString(); }
  _daysBetween(aISO,bISO){ const A=new Date(aISO); const B=new Date(bISO); A.setHours(0,0,0,0); B.setHours(0,0,0,0); return Math.round((B-A)/(1000*60*60*24)); }
  _fmtDate(iso){ return new Date(iso).toLocaleDateString('pt-BR'); }

  // ---------- Seed ----------
  _seed(){
    const admin={id:this._uuid(),name:'Administrador',email:'admin@escola.com',password:'123456',role:'gestor'};
    this.users=[admin];
    this.books=[
      { id:this._uuid(), title:'Dom Casmurro', author:'Machado de Assis', year:1899, isbn:'978-85-359-0277-5', category:'Literatura', cover:'https://images.unsplash.com/photo-1544947950-fa07a98d237f?w=480&h=640&fit=crop', summary:'Bentinho narra seu amor por Capitu e a dúvida da traição.', status:'disponivel', borrowerId:null, loanDateISO:null, dueDateISO:null, renewals:0 },
      { id:this._uuid(), title:'O Cortiço', author:'Aluísio Azevedo', year:1890, isbn:'978-85-254-1234-5', category:'Naturalismo', cover:'https://images.unsplash.com/photo-1481627834876-b7833e8f5570?w=480&h=640&fit=crop', summary:'Retrato naturalista da vida num cortiço carioca.', status:'disponivel', borrowerId:null, loanDateISO:null, dueDateISO:null, renewals:0 },
      { id:this._uuid(), title:'1984', author:'George Orwell', year:1949, isbn:'978-0-452-28423-4', category:'Ficção Científica', cover:'https://images.unsplash.com/photo-1495446815901-a7297e633e8d?w=480&h=640&fit=crop', summary:'Distopia sobre vigilância e autoritarismo.', status:'disponivel', borrowerId:null, loanDateISO:null, dueDateISO:null, renewals:0 },
    ];
    this.fees=[];
    this._persist();
  }

  // ---------- Theme ----------
  _initTheme(){ const saved=this._read(this.K.THEME,'light'); document.documentElement.setAttribute('data-theme',saved); this._updateThemeBtn(saved); }
  _toggleTheme(){ const curr=document.documentElement.getAttribute('data-theme')||'light'; const next=curr==='light'?'dark':'light'; document.documentElement.setAttribute('data-theme',next); this._write(this.K.THEME,next); this._updateThemeBtn(next); }
  _updateThemeBtn(theme){ document.getElementById('themeToggle').textContent = theme==='light' ? '🌙 Modo escuro' : '☀️ Modo claro'; }

  // ---------- Roles ----------
  _isGestor(){ return this.currentUser?.role==='gestor'; }
  _applyMenuPermissions(){ const restricted=['cadastroView','devolucaoView','relatoriosView','estoqueView']; document.querySelectorAll('.nav-btn').forEach(btn=>{ const tgt=btn.dataset.target; const hide=restricted.includes(tgt)&&!this._isGestor(); btn.classList.toggle('hidden',hide); if(hide&&btn.classList.contains('active')) document.querySelector('.nav-btn[data-target="dashboardView"]')?.click(); }); }
  _applyRegisterRoleRules(){ const sel=document.getElementById('regRole'); if(!sel) return; const hasGestor=this.users.some(u=>u.role==='gestor'); sel.innerHTML=hasGestor?`<option value="usuario">👤 Usuário</option>`:`<option value="gestor">🛡️ Gestor</option><option value="usuario">👤 Usuário</option>`; }

  // ---------- Binding ----------
  _bind(){
    // Tabs
    document.querySelectorAll('.tab-btn').forEach(btn=>btn.addEventListener('click',()=>{
      document.querySelectorAll('.tab-btn').forEach(b=>b.classList.remove('active'));
      document.querySelectorAll('.tab').forEach(t=>t.classList.remove('active'));
      btn.classList.add('active'); document.getElementById(btn.dataset.tab)?.classList.add('active');
    }));

    // Navigation
    document.querySelectorAll('.nav-btn').forEach(btn=>btn.addEventListener('click',()=>{
      document.querySelectorAll('.nav-btn').forEach(b=>b.classList.remove('active'));
      document.querySelectorAll('.panel').forEach(p=>p.classList.remove('active'));
      btn.classList.add('active');
      const target=btn.dataset.target; document.getElementById(target)?.classList.add('active');
      if(target==='dashboardView') this._renderBooks();
      if(target==='emprestimoView') this._renderLoanSelectors();
      if(target==='devolucaoView') this._renderLoanedList();
      if(target==='relatoriosView') this._refreshStats();
      if(target==='estoqueView') this._renderInventory();
    }));

    // Header
    document.getElementById('logoutBtn').addEventListener('click',()=>{ this.currentUser=null; localStorage.removeItem(this.K.SESSION); this._toast('Sessão encerrada.'); this._showAuth(); });
    document.getElementById('themeToggle').addEventListener('click',()=>this._toggleTheme());

    // Auth
    document.getElementById('loginForm').addEventListener('submit',(e)=>this._handleLogin(e));
    document.getElementById('registerForm').addEventListener('submit',(e)=>this._handleRegister(e));

    // Livro
    document.getElementById('bookForm').addEventListener('submit',(e)=>this._handleAddBook(e));
    document.getElementById('quickSearch').addEventListener('input',(e)=>this._renderBooks(e.target.value));
    document.getElementById('cardsGrid').addEventListener('click',(ev)=>{ const card=ev.target.closest('.book-card'); if(card) this._openBookModal(card.dataset.id); });

    // Busca/sort
    document.getElementById('btnSearch').addEventListener('click',()=>this._performSearch());
    document.getElementById('btnSort').addEventListener('click',()=>this._sortByTitle());

    // Empréstimo
    document.getElementById('loanForm').addEventListener('submit',(e)=>this._handleLoan(e));

    // Devolução / renovação / extravio
    document.getElementById('loanedList').addEventListener('click',(ev)=>this._handleLoansActions(ev));

    // Relatórios
    document.getElementById('btnReportDisp').addEventListener('click',()=>this._renderReportDisponiveis());
    document.getElementById('btnReportEmp').addEventListener('click',()=>this._renderReportEmprestados());
    document.getElementById('btnReportExtr').addEventListener('click',()=>this._renderExtrReport());
    document.getElementById('btnReportFees').addEventListener('click',()=>this._renderFeesReport());
    document.getElementById('btnDoc').addEventListener('click',()=>this._openDocs());
    document.getElementById('btnExport').addEventListener('click',()=>{ if(!this._isGestor()) return this._toast('Apenas gestor exporta.','error'); this._exportJSON(); });
    document.getElementById('btnImport').addEventListener('click',()=>{ if(!this._isGestor()) return this._toast('Apenas gestor importa.','error'); document.getElementById('importFile').click(); });
    document.getElementById('importFile').addEventListener('change',(e)=>{ const f=e.target.files?.[0]; if(f) this._importJSON(f); e.target.value=''; });

    // Modal book
    document.getElementById('modalClose').addEventListener('click',()=>this._closeModal('bookModal'));
    document.querySelector('#bookModal .modal-backdrop').addEventListener('click',()=>this._closeModal('bookModal'));

    // Estoque
    document.getElementById('invSearch').addEventListener('input',(e)=>this._renderInventory(e.target.value));
    document.getElementById('inventoryList').addEventListener('click',(ev)=>this._handleInventoryActions(ev));

    // Edit modal
    document.getElementById('editClose').addEventListener('click',()=>this._closeModal('editModal'));
    document.querySelector('#editModal .modal-backdrop').addEventListener('click',()=>this._closeModal('editModal'));
    document.getElementById('editForm').addEventListener('submit',(e)=>this._saveEdit(e));
  }

  // ---------- Auth ----------
  _checkAuth(){ this.currentUser ? this._showApp() : this._showAuth(); }
  _showApp(){ document.getElementById('authView').classList.add('hidden'); document.getElementById('appView').classList.remove('hidden'); this._renderUserInfo(); this._applyMenuPermissions(); this._renderBooks(); this._renderLoanSelectors(); this._renderLoanedList(); this._refreshStats(); }
  _showAuth(){ document.getElementById('appView').classList.add('hidden'); document.getElementById('authView').classList.remove('hidden'); this._renderUserInfo(); }
  _renderUserInfo(){ const info=document.getElementById('userInfo'); const out=document.getElementById('logoutBtn'); if(this.currentUser){ info.textContent=`${this.currentUser.name} (${this.currentUser.role})`; out.classList.remove('hidden'); } else { info.textContent=''; out.classList.add('hidden'); } }
  async _handleLogin(e){ e.preventDefault(); const btn=e.target.querySelector('button[type="submit"]'); this._loading(btn,true); await new Promise(r=>setTimeout(r,250)); const email=document.getElementById('loginEmail').value.trim().toLowerCase(); const pw=document.getElementById('loginPassword').value; const u=this.users.find(x=>x.email.toLowerCase()===email && x.password===pw); if(!u){ this._toast('Credenciais inválidas.','error'); this._loading(btn,false); return; } this.currentUser=u; this._write(this.K.SESSION,u); this._loading(btn,false); this._toast('Bem-vindo!'); this._showApp(); }
  async _handleRegister(e){ e.preventDefault(); const btn=e.target.querySelector('button[type="submit"]'); this._loading(btn,true); await new Promise(r=>setTimeout(r,250)); const name=document.getElementById('regName').value.trim(); const email=document.getElementById('regEmail').value.trim().toLowerCase(); const pw=document.getElementById('regPassword').value; const wanted=document.getElementById('regRole').value; if(!name||!email||!pw){ this._toast('Preencha todos os campos.','error'); this._loading(btn,false); return; } if(pw.length<6){ this._toast('Senha mínima: 6.','error'); this._loading(btn,false); return; } if(this.users.some(u=>u.email.toLowerCase()===email)){ this._toast('E-mail já cadastrado.','error'); this._loading(btn,false); return; } const role=this.users.some(u=>u.role==='gestor')?'usuario':(wanted||'gestor'); const u={id:this._uuid(),name,email,password:pw,role}; this.users.push(u); this._persist(); e.target.reset(); document.querySelector('.tab-btn[data-tab="loginTab"]').click(); this._loading(btn,false); this._toast('Usuário criado! Faça login.'); this._applyRegisterRoleRules(); }

  // ---------- Books ----------
  _renderBooks(filter=''){ const grid=document.getElementById('cardsGrid'); const term=filter.trim().toLowerCase(); const items=term?this.books.filter(b=>b.title.toLowerCase().includes(term)||b.author.toLowerCase().includes(term)):this.books; if(!items.length){ grid.innerHTML='<p class="muted">Nenhum livro encontrado.</p>'; return; } grid.innerHTML = items.map(b=>{ let statusClass='status-available', statusLabel='Disponível'; if(b.status==='emprestado'){ statusClass='status-borrowed'; statusLabel='Emprestado'; } if(b.status==='extraviado'){ statusClass='status-lost'; statusLabel='Extraviado'; } const cover=b.cover?`<img src="${b.cover}" alt="Capa do livro ${b.title}">`:'📘'; return `<div class="book-card" data-id="${b.id}"><div class="book-cover">${cover}</div><div class="book-info"><div class="book-title">${b.title}</div><div class="book-author">${b.author}</div><div class="book-meta"><span>${b.year}</span><span>ISBN ${b.isbn}</span><span>${b.category}</span></div><span class="book-status ${statusClass}">${statusLabel}</span></div></div>`; }).join(''); }
  async _handleAddBook(e){ e.preventDefault(); if(!this._isGestor()) return this._toast('Somente gestor pode cadastrar.','error'); const btn=e.target.querySelector('button[type="submit"]'); this._loading(btn,true); await new Promise(r=>setTimeout(r,200)); const title=document.getElementById('bkTitle').value.trim(); const author=document.getElementById('bkAuthor').value.trim(); const year=parseInt(document.getElementById('bkYear').value,10); const isbn=document.getElementById('bkISBN').value.trim(); const category=document.getElementById('bkCategory').value.trim()||'Geral'; const summary=document.getElementById('bkSummary').value.trim()||'Sem resumo informado.'; const cover=document.getElementById('bkCover').value.trim(); if(!title||!author||!isbn||Number.isNaN(year)){ this._toast('Preencha todos os campos obrigatórios.','error'); this._loading(btn,false); return; } if(this.books.some(b=>b.isbn.toLowerCase()===isbn.toLowerCase())){ this._toast('ISBN já existente.','error'); this._loading(btn,false); return; } this.books.push({id:this._uuid(),title,author,year,isbn,category,cover,summary,status:'disponivel',borrowerId:null,loanDateISO:null,dueDateISO:null,renewals:0}); this._persist(); e.target.reset(); this._toast('Livro cadastrado!'); this._renderBooks(document.getElementById('quickSearch').value); this._refreshStats(); this._loading(btn,false); }
  _performSearch(){ const term=document.getElementById('searchTerm').value.trim().toLowerCase(); const list=term?this.books.filter(b=>b.title.toLowerCase().includes(term)||b.author.toLowerCase().includes(term)):[]; this._renderList(list,'searchResults'); if(!term) this._toast('Dica: digite um termo para buscar.','error'); }
  _sortByTitle(){ const a=this.books.slice(); for(let i=1;i<a.length;i++){ const k=a[i]; let j=i-1; while(j>=0&&a[j].title.toLowerCase()>k.title.toLowerCase()){ a[j+1]=a[j]; j--; } a[j+1]=k; } this._renderList(a,'searchResults'); this._toast('Ordenado por título.'); }
  _renderList(list,target){ const area=document.getElementById(target); if(!list.length){ area.innerHTML='<p class="muted">Nada a exibir.</p>'; return; } area.innerHTML=list.map(b=>`<div class="list-item"><div><strong>${b.title}</strong><div class="muted">${b.author} • ${b.year} • ISBN ${b.isbn}</div></div></div>`).join(''); }

  // ---------- Loans ----------
  _userHasOverdue(userId){ const today=this._todayISO(); return this.books.some(b=>b.borrowerId===userId && b.status==='emprestado' && b.dueDateISO && this._daysBetween(b.dueDateISO,today)<0); }
  _userHasPendingFees(userId){ return this.fees.some(f=>f.userId===userId && f.status!=='pago'); }
  _renderLoanSelectors(){ const selB=document.getElementById('loanBookSelect'); const selU=document.getElementById('loanUserSelect'); const disp=this.books.filter(b=>b.status==='disponivel'); selB.innerHTML=disp.length?disp.map(b=>`<option value="${b.id}">${b.title} — ${b.author}</option>`).join(''):`<option disabled>Sem livros disponíveis</option>`; selB.disabled=disp.length===0; if(this._isGestor()){ selU.innerHTML=this.users.map(u=>`<option value="${u.id}">${u.name} (${u.role})</option>`).join(''); selU.value=this.currentUser.id; } else { selU.innerHTML=`<option value="${this.currentUser?.id}">${this.currentUser?.name} (você)</option>`; } }
  _handleLoan(e){ e.preventDefault(); const idB=document.getElementById('loanBookSelect').value; const idU=document.getElementById('loanUserSelect').value; const b=this.books.find(x=>x.id===idB); const u=this.users.find(x=>x.id===idU); if(!b||!u) return this._toast('Seleção inválida.','error'); if(b.status!=='disponivel') return this._toast('Livro indisponível.','error'); if(this._userHasOverdue(idU)) return this._toast('Usuário com empréstimo em atraso. Regularize para emprestar novamente.','error'); if(this._userHasPendingFees(idU)) return this._toast('Usuário com taxas pendentes. Quite as taxas para emprestar.','error'); b.status='emprestado'; b.borrowerId=idU; b.loanDateISO=new Date().toISOString(); b.dueDateISO=this._addDays(b.loanDateISO,this.CFG.LOAN_DAYS); b.renewals=0; this._persist(); this._toast(`Emprestado até ${this._fmtDate(b.dueDateISO)} • Atraso: ${this._BRL(this.CFG.LATE_FEE_PER_DAY)}/dia • Extravio: ${this._BRL(this.CFG.LOST_FEE)}.`); this._renderLoanSelectors(); this._renderLoanedList(); this._renderBooks(document.getElementById('quickSearch').value); this._refreshStats(); }
  _handleLoansActions(ev){ const dev=ev.target?.getAttribute?.('data-dev'); const ren=ev.target?.getAttribute?.('data-renew'); const lost=ev.target?.getAttribute?.('data-lost'); if(dev) return this._doReturn(dev); if(ren) return this._doRenew(ren); if(lost) return this._doLost(lost); }
  _doReturn(bookId){ if(!this._isGestor()) return this._toast('Apenas gestor devolve.','error'); const b=this.books.find(x=>x.id===bookId); if(!b) return; if(b.status!=='emprestado') return this._toast('Livro não está emprestado.','error'); const hoje=this._todayISO(); const overdueDays=Math.max(0, this._daysBetween(b.dueDateISO, hoje)); let feeMsg=''; if(overdueDays>0){ const amount=overdueDays*this.CFG.LATE_FEE_PER_DAY; this._addFee(b.borrowerId,b.id,'atraso',amount,`Devolução com ${overdueDays} dia(s) de atraso`); feeMsg=` Taxa gerada: ${this._BRL(amount)}.`; } b.status='disponivel'; b.borrowerId=null; b.loanDateISO=null; b.dueDateISO=null; b.renewals=0; this._persist(); this._toast('Devolução registrada.'+feeMsg); this._renderLoanedList(); this._renderBooks(document.getElementById('quickSearch').value); this._refreshStats(); }
  _doRenew(bookId){ if(!this._isGestor()) return this._toast('Apenas gestor renova.','error'); const b=this.books.find(x=>x.id===bookId); if(!b||b.status!=='emprestado') return; if((b.renewals||0) >= this.CFG.MAX_RENEWALS) return this._toast('Limite de renovações atingido (2).','error'); b.dueDateISO=this._addDays(b.dueDateISO||b.loanDateISO,this.CFG.RENEW_DAYS); b.renewals=(b.renewals||0)+1; this._persist(); this._toast(`Renovado. Novo prazo: ${this._fmtDate(b.dueDateISO)}. (${b.renewals}/${this.CFG.MAX_RENEWALS})`); this._renderLoanedList(); this._refreshStats(); }
  _doLost(bookId){ if(!this._isGestor()) return this._toast('Apenas gestor marca extravio.','error'); const b=this.books.find(x=>x.id===bookId); if(!b) return; if(!confirm('Confirmar extravio? Uma taxa será lançada.')) return; if(b.status==='emprestado' && b.borrowerId){ this._addFee(b.borrowerId,b.id,'extravio',this.CFG.LOST_FEE,'Extravio do livro'); } b.status='extraviado'; b.borrowerId=null; b.loanDateISO=null; b.dueDateISO=null; this._persist(); this._toast('Livro marcado como extraviado.'); this._renderLoanedList(); this._renderInventory(document.getElementById('invSearch').value); this._renderBooks(document.getElementById('quickSearch').value); this._refreshStats(); }
  _renderLoanedList(){ const cont=document.getElementById('loanedList'); const list=this.books.filter(b=>b.status==='emprestado').filter(b=> this._isGestor()?true:b.borrowerId===this.currentUser?.id); if(!list.length){ cont.innerHTML='<p class="muted">Nenhum livro emprestado.</p>'; return; } const today=this._todayISO(); cont.innerHTML=list.map(b=>{ const who=this.users.find(u=>u.id===b.borrowerId)?.name||'—'; const when=b.loanDateISO?new Date(b.loanDateISO).toLocaleString('pt-BR'):'—'; const due=b.dueDateISO?this._fmtDate(b.dueDateISO):'—'; const diff = b.dueDateISO ? this._daysBetween(today, b.dueDateISO) : 0; const badge = diff<0 ? `<span class="badge overdue">${-diff} dia(s) de atraso</span>` : diff<=3 ? `<span class="badge due">${diff} dia(s) restantes</span>` : `<span class="badge ok">${diff} dia(s) restantes</span>`; const renewBtn = this._isGestor() && (b.renewals||0) < this.CFG.MAX_RENEWALS ? `<button class="btn" data-renew="${b.id}">🔁 Renovar +15d</button>` : `<span class="badge muted">Renovações: ${b.renewals||0}/${this.CFG.MAX_RENEWALS}</span>`; const btns = this._isGestor() ? `<div class="row" style="gap:.4rem;"><button class="btn danger" data-dev="${b.id}">Devolver</button>${renewBtn}<button class="btn" data-lost="${b.id}">❌ Extravio</button></div>` : ''; return `<div class="list-item"><div><strong>${b.title}</strong><div class="muted">Usuário: ${who} • Empréstimo: ${when} • Devolver até: <strong>${due}</strong> ${badge}</div></div>${btns}</div>`; }).join(''); }

  // ---------- Fees ----------
  _addFee(userId, bookId, type, amount, description){ this.fees.push({ id:this._uuid(), userId, bookId, type, amount, description, status:'pendente', createdAt:new Date().toISOString() }); this._persist(); }
  _renderFeesReport(){ const area=document.getElementById('reportArea'); area.onclick = null; if(!this.fees.length){ area.innerHTML='<p class="muted">Sem taxas registradas.</p>'; return; } const rows = this.fees.map(f=>{ const u=this.users.find(x=>x.id===f.userId)?.name||'—'; const b=this.books.find(x=>x.id===f.bookId)?.title||'—'; const when=this._fmtDate(f.createdAt); const status = f.status==='pago' ? '<span class="badge ok">pago</span>' : '<span class="badge overdue">pendente</span>'; const btn = (this._isGestor() && f.status!=='pago') ? `<button class="btn success" data-pay="${f.id}">Quitar</button>` : ''; return `<div class="list-item"><div><strong>${f.type==='atraso'?'Atraso':'Extravio'}</strong> — ${this._BRL(f.amount)} ${status}<div class="muted">Usuário: ${u} • Livro: ${b} • Data: ${when} • ${f.description||''}</div></div>${btn}</div>`; }).join(''); area.innerHTML = rows;
    area.onclick = (ev)=>{ const id=ev.target?.getAttribute?.('data-pay'); if(!id) return; const fee=this.fees.find(x=>x.id===id); if(!fee) return; fee.status='pago'; this._persist(); this._toast('Taxa quitada.'); this._renderFeesReport(); this._refreshStats(); };
  }

  // ---------- Reports (Disponíveis, Emprestados, Extravios) ----------
  _renderReportDisponiveis(){ const area=document.getElementById('reportArea'); area.onclick=null; const list=this.books.filter(b=>b.status==='disponivel'); if(!list.length){ area.innerHTML='<p class="muted">Nenhum livro disponível.</p>'; return; } area.innerHTML = list.map(b=>`<div class="list-item"><div><strong>${b.title}</strong><div class="muted">${b.author} • ${b.year} • ISBN ${b.isbn} • ${b.category}</div></div></div>`).join(''); }
  _renderReportEmprestados(){ const area=document.getElementById('reportArea'); area.onclick=null; const list=this.books.filter(b=>b.status==='emprestado'); if(!list.length){ area.innerHTML='<p class="muted">Nenhum livro emprestado.</p>'; return; } const today=this._todayISO(); area.innerHTML = list.map(b=>{ const u=this.users.find(x=>x.id===b.borrowerId)?.name||'—'; const due=this._fmtDate(b.dueDateISO); const diff=this._daysBetween(today,b.dueDateISO); const badge = diff<0 ? `<span class="badge overdue">${-diff} atraso</span>` : `<span class="badge ok">${diff} dias</span>`; return `<div class="list-item"><div><strong>${b.title}</strong><div class="muted">Usuário: ${u} • Vencimento: ${due} ${badge}</div></div>${this._isGestor()?`<button class="btn" data-lost="${b.id}">❌ Lançar extravio</button>`:''}</div>`; }).join('');
    area.onclick = (ev)=>{ const id=ev.target?.getAttribute?.('data-lost'); if(!id) return; this._doLost(id); };
  }
  _renderExtrReport(){ const area=document.getElementById('reportArea'); area.onclick=null; const extrBooks=this.books.filter(b=>b.status==='extraviado'); const feeExtr=this.fees.filter(f=>f.type==='extravio'); let html=''; html += `<h3>📚 Livros extraviados</h3>`; if(!extrBooks.length){ html += '<p class="muted">Nenhum livro marcado como extraviado.</p>'; } else { html += extrBooks.map(b=>`<div class="list-item"><div><strong>${b.title}</strong><div class="muted">${b.author} • ${b.year} • ISBN ${b.isbn}</div></div>${this._isGestor()?`<button class="btn success" data-reactivate="${b.id}">Reativar</button>`:''}</div>`).join(''); }
    html += `<h3 style="margin-top:1rem;">🧾 Taxas de extravio</h3>`; if(!feeExtr.length){ html += '<p class="muted">Nenhuma taxa de extravio.</p>'; } else { html += feeExtr.map(f=>{ const u=this.users.find(x=>x.id===f.userId)?.name||'—'; const b=this.books.find(x=>x.id===f.bookId)?.title||'—'; const when=this._fmtDate(f.createdAt); const status = f.status==='pago' ? '<span class="badge ok">pago</span>' : '<span class="badge overdue">pendente</span>'; const btn = (this._isGestor() && f.status!=='pago') ? `<button class="btn success" data-pay="${f.id}">Quitar</button>` : ''; return `<div class="list-item"><div><strong>${b}</strong> — ${this._BRL(f.amount)} ${status}<div class="muted">Usuário: ${u} • Data: ${when} • ${f.description||''}</div></div>${btn}</div>`; }).join(''); }
    area.innerHTML = html;
    area.onclick = (ev)=>{ const idP=ev.target?.getAttribute?.('data-pay'); const idR=ev.target?.getAttribute?.('data-reactivate'); if(idP){ const fee=this.fees.find(x=>x.id===idP); if(!fee) return; fee.status='pago'; this._persist(); this._toast('Taxa quitada.'); this._renderExtrReport(); this._refreshStats(); } if(idR){ if(!this._isGestor()) return this._toast('Apenas gestor.','error'); const b=this.books.find(x=>x.id===idR); if(!b) return; b.status='disponivel'; b.borrowerId=null; b.loanDateISO=null; b.dueDateISO=null; b.renewals=0; this._persist(); this._toast('Livro reativado (disponível).'); this._renderExtrReport(); this._renderBooks(document.getElementById('quickSearch').value); this._refreshStats(); } };
  }

  // ---------- Reports / Export ----------
  _refreshStats(){ document.getElementById('statTotal').textContent=this.books.length; document.getElementById('statDisp').textContent=this.books.filter(b=>b.status==='disponivel').length; document.getElementById('statEmp').textContent=this.books.filter(b=>b.status==='emprestado').length; document.getElementById('statExtr').textContent=this.books.filter(b=>b.status==='extraviado').length; document.getElementById('statFees').textContent=this.fees.filter(f=>f.status!=='pago').length; }
  _openDocs(){ const w=window.open('','doc','width=900,height=700'); if(!w) return alert('Habilite pop-ups.'); w.document.write(`<html><head><meta charset="utf-8"><title>Documentação</title></head><body style="font-family:Segoe UI,Arial;padding:20px;"><h1>Regras do Sistema</h1><ul><li>Prazo de empréstimo: ${this.CFG.LOAN_DAYS} dias; máx. ${this.CFG.MAX_RENEWALS} renovações de ${this.CFG.RENEW_DAYS} dias.</li><li>Taxas: atraso ${this._BRL(this.CFG.LATE_FEE_PER_DAY)}/dia; extravio ${this._BRL(this.CFG.LOST_FEE)}.</li><li>Empréstimo bloqueado se houver atraso vigente ou taxas pendentes.</li></ul></body></html>`); w.document.close(); }
  _exportJSON(){ const blob=new Blob([JSON.stringify({users:this.users,books:this.books,fees:this.fees,exportedAt:new Date().toISOString(),cfg:this.CFG},null,2)],{type:'application/json'}); const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download='biblioteca_backup.json'; a.click(); URL.revokeObjectURL(url); this._toast('Backup exportado.'); }
  async _importJSON(file){ try{ const json=JSON.parse(await file.text()); if(!Array.isArray(json.users)||!Array.isArray(json.books)) throw new Error('Arquivo inválido'); if(!json.users.some(u=>u.role==='gestor')) throw new Error('Backup precisa ter um gestor'); if(!confirm('Substituir dados atuais?')) return; this.users=json.users; this.books=json.books; this.fees=Array.isArray(json.fees)?json.fees:[]; this._persist(); this._applyRegisterRoleRules(); this._applyMenuPermissions(); this._renderUserInfo(); this._renderBooks(); this._renderLoanSelectors(); this._renderLoanedList(); this._refreshStats(); this._toast('Dados importados.'); } catch(e){ this._toast('Falha ao importar: '+e.message,'error'); } }

  // ---------- Inventory (gestor) ----------
  _renderInventory(filter=''){ if(!this._isGestor()) return; const area=document.getElementById('inventoryList'); const term=filter.trim().toLowerCase(); const list=term?this.books.filter(b=>[b.title,b.author,b.isbn].join(' ').toLowerCase().includes(term)):this.books; if(!list.length){ area.innerHTML='<p class="muted">Nenhum item.</p>'; return; } area.innerHTML=list.map(b=>{ const tag=b.status==='emprestado'?'<span class="book-status status-borrowed">Emprestado</span>':(b.status==='extraviado'?'<span class="book-status status-lost">Extraviado</span>':'<span class="book-status status-available">Disponível</span>'); const editBtn=`<button class="btn" data-edit="${b.id}">✏️ Editar</button>`; const delBtn=`<button class="btn danger" data-del="${b.id}">Excluir</button>`; return `<div class="list-item"><div><strong>${b.title}</strong><div class="muted">${b.author} • ${b.year} • ISBN ${b.isbn} • ${b.category}</div>${tag}</div><div class="row" style="gap:.4rem;">${editBtn}${delBtn}</div></div>`; }).join(''); }
  _handleInventoryActions(ev){ const del=ev.target?.getAttribute?.('data-del'); const edit=ev.target?.getAttribute?.('data-edit'); if(del){ if(!this._isGestor()) return this._toast('Apenas gestor.','error'); const b=this.books.find(x=>x.id===del); if(!b) return; if(b.status==='emprestado') return this._toast('Não é possível excluir um livro emprestado.','error'); if(!confirm(`Excluir "${b.title}"?`)) return; this.books=this.books.filter(x=>x.id!==del); this._persist(); this._toast('Livro excluído.'); this._renderInventory(document.getElementById('invSearch').value); this._renderBooks(document.getElementById('quickSearch').value); this._refreshStats(); } if(edit){ this._openEditModal(edit); } }
  _openEditModal(id){ const b=this.books.find(x=>x.id===id); if(!b) return; this._editingId=id; document.getElementById('edTitle').value=b.title; document.getElementById('edAuthor').value=b.author; document.getElementById('edYear').value=b.year; document.getElementById('edISBN').value=b.isbn; document.getElementById('edCategory').value=b.category||''; document.getElementById('edSummary').value=b.summary||''; document.getElementById('edCover').value=b.cover||''; document.getElementById('edStatus').value=b.status==='extraviado'?'extraviado':'disponivel'; document.getElementById('editModal').classList.remove('hidden'); }
  _saveEdit(e){ e.preventDefault(); if(!this._isGestor()) return this._toast('Apenas gestor edita.','error'); const b=this.books.find(x=>x.id===this._editingId); if(!b) return; const title=document.getElementById('edTitle').value.trim(); const author=document.getElementById('edAuthor').value.trim(); const year=parseInt(document.getElementById('edYear').value,10); const isbn=document.getElementById('edISBN').value.trim(); const category=document.getElementById('edCategory').value.trim()||'Geral'; const summary=document.getElementById('edSummary').value.trim(); const cover=document.getElementById('edCover').value.trim(); const status=document.getElementById('edStatus').value; if(!title||!author||!isbn||Number.isNaN(year)) return this._toast('Dados inválidos.','error'); if(this.books.some(x=>x.id!==b.id && x.isbn.toLowerCase()===isbn.toLowerCase())) return this._toast('ISBN já existente.','error'); Object.assign(b,{title,author,year,isbn,category,summary,cover}); if(status==='disponivel'){ b.status='disponivel'; b.borrowerId=null; b.loanDateISO=null; b.dueDateISO=null; b.renewals=0; } else if(status==='extraviado'){ b.status='extraviado'; } this._persist(); this._toast('Livro atualizado.'); this._closeModal('editModal'); this._renderInventory(document.getElementById('invSearch').value); this._renderBooks(document.getElementById('quickSearch').value); this._refreshStats(); }
  _openBookModal(id){ const b=this.books.find(x=>x.id===id); if(!b) return; const borrower = b.borrowerId ? (this.users.find(u=>u.id===b.borrowerId)?.name||'—') : '—'; const when=b.loanDateISO?new Date(b.loanDateISO).toLocaleString('pt-BR'):'—'; const due=b.dueDateISO?this._fmtDate(b.dueDateISO):'—'; const html = `<div class="modal-body"><div class="modal-book"><div class="cover">${b.cover?`<img src="${b.cover}" alt="Capa do livro ${b.title}">`:'📘'}</div><div class="meta"><h3>${b.title}</h3><div class="muted">${b.author} • ${b.year} • ISBN ${b.isbn} • ${b.category}</div><p style="margin-top:.6rem;"><strong>Resumo:</strong><br>${b.summary||'Sem resumo.'}</p><p class="muted" style="margin-top:.6rem;">Status: ${b.status}${b.status==='emprestado'?` • Usuário: ${borrower} • Devolver até: ${due} • Empréstimo: ${when}`:''}</p></div></div></div>`; document.getElementById('modalBody').innerHTML=html; document.getElementById('bookModal').classList.remove('hidden'); }
  _closeModal(id){ document.getElementById(id).classList.add('hidden'); }

  // ---------- UI helpers ----------
  _toast(msg,type='success'){ const el=document.getElementById('toast'); el.textContent=msg; el.className=`toast ${type}`; el.classList.remove('hidden'); clearTimeout(this._t); this._t=setTimeout(()=>el.classList.add('hidden'),2600); }
  _loading(btn,on){ const sp=btn?.querySelector('.loading'); if(sp){ sp.classList.toggle('hidden',!on); btn.disabled=!!on; } }
}

// Boot
document.addEventListener('DOMContentLoaded', ()=>{ window.app = new App(); });
