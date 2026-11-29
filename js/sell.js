/* sell.js - the "list a book" form. Also handles editing (sell.html?edit=ID). */

(async function () {
  const user = await initPage('sell');
  if (!requireLogin(user)) return;

  $$('.cur').forEach((el) => { el.textContent = CONFIG.currency; });

  /* ---------- build the form controls from CONFIG ---------- */
  $('#dept').replaceChildren(
    h('option', { value: '' }, 'Choose one'),
    ...CONFIG.departments.map((d) => h('option', { value: d }, d)));
  $('#semester').replaceChildren(
    h('option', { value: '' }, 'Choose one'),
    ...CONFIG.semesters.map((s) => h('option', { value: String(s) }, `Semester ${s}`)));
  $('#spot').replaceChildren(
    ...CONFIG.meetSpots.map((s) => h('option', { value: s }, s)));
  $('#conditions').replaceChildren(
    ...CONFIG.conditions.map((c) =>
      h('label', { class: 'choice' },
        h('input', { type: 'radio', name: 'condition', value: c.key }),
        h('span', { class: 'choice-body' }, h('strong', null, c.label), h('small', null, c.hint)))));

  // Pre-select the seller's own department and semester. Saves two taps.
  $('#dept').value = user.dept;
  $('#semester').value = String(user.semester);

  /* ---------- editing an existing listing? ---------- */
  let editing = null;
  const editId = getQuery().get('edit');
  if (editId) {
    const found = await Store.getBook(editId);
    if (found && found.sellerId === user.id) editing = found;
    else toast('That listing is not yours to edit, so this is a new one.');
  }

  let photos = [];

  if (editing) {
    document.title = `Edit listing | ${CONFIG.siteName}`;
    $('#page-title').textContent = 'Edit your listing';
    $('#page-sub').textContent = 'Change anything you like and save.';
    $('#submit-btn').textContent = 'Save changes';
    $('#title').value = editing.title;
    $('#author').value = editing.author;
    $('#dept').value = editing.dept;
    $('#semester').value = String(editing.semester);
    $(`input[name="condition"][value="${editing.condition}"]`).checked = true;
    $('#original').value = editing.original;
    $('#price').value = editing.price;
    $('#description').value = editing.description;
    $('#spot').value = editing.spot;
    photos = [...editing.photos];
  }

  /* ---------- price meter ---------- */
  const shopPct = Math.round(CONFIG.shopRate * 100);
  $('#meter-shop').style.left = shopPct + '%';

  function updateMeter() {
    const original = Number($('#original').value);
    const price = Number($('#price').value);
    const fill = $('#meter-fill');
    const text = $('#meter-text');

    if (!(original > 0) || !(price > 0)) {
      fill.style.width = '0';
      text.textContent = 'Fill in both prices and we will show how you compare with the shop.';
      return;
    }
    const pct = Math.round((price / original) * 100);
    fill.style.width = Math.min(100, pct) + '%';

    if (price > original) {
      text.textContent = 'This is more than the new price. Juniors would buy it new instead.';
    } else {
      const shop = Math.round(original * CONFIG.shopRate);
      text.textContent = `You are asking ${pct}% of the new price. The shop would pay about ${money(shop)}, you get ${money(price)}.`;
    }
  }
  $('#original').addEventListener('input', updateMeter);
  $('#price').addEventListener('input', updateMeter);

  $$('[data-pct]').forEach((btn) =>
    btn.addEventListener('click', () => {
      const original = Number($('#original').value);
      if (!(original > 0)) {
        toast('Type the price when new first, then pick a quick price.');
        $('#original').focus();
        return;
      }
      $('#price').value = Math.round((original * Number(btn.dataset.pct)) / 100 / 5) * 5;
      updateMeter();
    }));
  updateMeter();

  /* ---------- photos ----------
     A phone photo is several MB. localStorage only holds about 5 MB for the
     whole site, so we shrink every photo to 800px wide JPEG before saving. */
  function shrink(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, 800 / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        URL.revokeObjectURL(url);
        resolve(canvas.toDataURL('image/jpeg', 0.7));
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('That file is not a picture we can read.'));
      };
      img.src = url;
    });
  }

  function renderPhotos() {
    $('#photo-previews').replaceChildren(
      ...photos.map((src, i) =>
        h('div', { class: 'thumb-edit' },
          h('img', { src, alt: `Photo ${i + 1}` }),
          h('button', {
            type: 'button', 'aria-label': `Remove photo ${i + 1}`,
            onclick: () => { photos.splice(i, 1); renderPhotos(); }
          }, icon('close', 18)))));
    $('#photo-btn').textContent = photos.length ? 'Add another photo' : 'Choose photos';
    $('#photo-btn').hidden = photos.length >= 3;
  }

  $('#photos').addEventListener('change', async (e) => {
    const files = [...e.target.files];
    e.target.value = '';
    for (const file of files) {
      if (photos.length >= 3) { toast('That is 3 photos, the maximum.'); break; }
      try {
        photos.push(await shrink(file));
      } catch (err) {
        toast(err.message);
      }
    }
    renderPhotos();
  });
  renderPhotos();

  /* ---------- submit ---------- */
  function showErrors(messages) {
    const box = $('#form-errors');
    box.replaceChildren(
      h('p', null, messages.length === 1 ? 'One thing to fix:' : 'A few things to fix:'),
      h('ul', null, ...messages.map((m) => h('li', null, m))));
    box.hidden = false;
    box.focus();
  }

  $('#sell-form').addEventListener('submit', async (e) => {
    e.preventDefault();

    const data = {
      title: $('#title').value,
      author: $('#author').value,
      dept: $('#dept').value,
      semester: $('#semester').value,
      condition: ($('input[name="condition"]:checked') || {}).value,
      original: $('#original').value,
      price: $('#price').value,
      description: $('#description').value,
      spot: $('#spot').value,
      photos
    };

    const problems = [];
    if (!data.title.trim()) problems.push('Add the book title.');
    if (!data.dept) problems.push('Pick a department.');
    if (!data.semester) problems.push('Pick the semester this book is for.');
    if (!data.condition) problems.push('Pick the condition of the book.');
    if (!(Number(data.original) > 0)) problems.push('Enter what the book cost when it was new.');
    if (!(Number(data.price) > 0)) problems.push('Enter your price.');
    else if (Number(data.price) > Number(data.original)) problems.push('Your price is higher than the new price.');
    if (problems.length) { showErrors(problems); return; }

    $('#submit-btn').disabled = true;
    try {
      const saved = editing ? await Store.updateBook(editing.id, data) : await Store.addBook(data);
      location.href = `book.html?id=${encodeURIComponent(saved.id)}`;
    } catch (err) {
      showErrors([err.message]);
      $('#submit-btn').disabled = false;
    }
  });
})();
