import { makeCode } from './code.js?v=my045e4e';
import { normal } from './vault.js?v=my045e4e';
const $ = (s) => document.querySelector(s), one = $('#password'), two = $('#again'), note = $('#lock-note'), go = $('#make'), copy = $('#copy');
$('#show').onchange = (e) => { one.type = two.type = e.target.checked ? 'text' : 'password'; };
$('form').onsubmit = async (e) => {
  e.preventDefault();
  if (go.disabled) return;
  if (!normal(one.value)) { note.textContent = 'Type a password first.'; one.focus(); return; }
  if (normal(one.value) !== normal(two.value)) { note.textContent = 'The two passwords don’t match.'; two.focus(); return; }
  go.disabled = true; note.textContent = 'Making your code…';
  try {
    $('#code').value = await makeCode(one.value, document.documentElement.dataset.key);
    one.value = two.value = ''; note.textContent = '';
    $('form').hidden = true; $('#done').hidden = false; $('#done h2').focus();
  } catch { note.textContent = 'This browser couldn’t make a code. Try another one.'; }
  go.disabled = false;
};
copy.onclick = async () => {
  try { await navigator.clipboard.writeText($('#code').value); copy.textContent = 'Copied'; }
  catch { $('#code').focus(); $('#code').select(); }
};
