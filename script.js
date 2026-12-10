// Данные каталога и поздравлений
const products = [
    { name: 'Классический', desc: '6 конфет с пожеланиями' },
    { name: 'Романтический', desc: '6 конфет для близких' },
    { name: 'Праздничный', desc: '6 конфет к особому дню' }
];

const examples = [
    'Спасибо, что ты рядом!',
    'Пусть каждый день приносит радость.',
    'Ты делаешь этот мир теплее.',
    'Желаю исполнения самых заветных желаний!',
    'Пусть у тебя всегда будет повод улыбнуться.',
    'Сладких моментов и счастливых воспоминаний!'
];

const $ = id => document.getElementById(id);
const emptyMessages = () => Array.from({ length: 6 }, () => ({ text: '', photo: '' }));
let messages = emptyMessages();
let selectedProduct = 0;
let activeCandy = 0;
let order = null;
let page = 'home';
let uploading = false;

// Заполнение каталога
function initCatalog() {
    document.querySelectorAll('[data-image]').forEach(img => {
        img.src = ASSETS[img.dataset.image];
    });

    $('products').innerHTML = products.map((product, i) => `
        <article class="product">
            <img src="${ASSETS.products[i]}" alt="${product.name}">
            <h3>${product.name}</h3>
            <p>${product.desc}</p>
            <div class="price">800 ₽</div>
            <button class="btn" data-product="${i}">Подробнее →</button>
        </article>
    `).join('');

    $('products').addEventListener('click', event => {
        const button = event.target.closest('[data-product]');
        if (!button) return;
        selectedProduct = Number(button.dataset.product);
        go('constructor');
    });
}

// Навигация между страницами
function go(name) {
    if (location.hash === '#' + name) showPage();
    else location.hash = name;
}

function isComplete() {
    return messages.every(message => message.text.trim() !== '');
}

function showPage() {
    let name = location.hash.slice(1) || 'home';
    const homeSections = ['home', 'catalog', 'about', 'contacts'];
    const validPages = [...homeSections, 'constructor', 'preview', 'order', 'success', 'recipient'];

    if (!validPages.includes(name)) name = 'home';
    if (['preview', 'order'].includes(name) && (!isComplete() || uploading)) {
        go('constructor');
        return;
    }
    if (['success', 'recipient'].includes(name) && !order) {
        go('home');
        return;
    }

    page = name;
    const isHome = homeSections.includes(name);
    const isStory = name === 'preview' || name === 'recipient';
    $('header').hidden = name === 'recipient';
    $('my-story').hidden = !order;
    $('home-page').hidden = !isHome;
    $('constructor-page').hidden = name !== 'constructor';
    $('order-page').hidden = name !== 'order';
    $('success-page').hidden = name !== 'success';
    $('story-page').hidden = !isStory;

    if (name === 'constructor') updateEditor();
    if (name === 'order') showSummary('order-summary', selectedProduct);
    if (name === 'success') showSummary('success-summary', order.product);
    if (isStory) showStory(name === 'preview');

    if (isHome && name !== 'home') $(name).scrollIntoView();
    else window.scrollTo(0, 0);
}

// Карточки конфет
function renderCandies(id, data, editor = false) {
    $(id).innerHTML = data.map((message, i) => `
        <button type="button" class="candy ${editor && i === activeCandy ? 'active' : ''}" data-candy="${i}" ${editor ? `aria-pressed="${i === activeCandy}"` : ''}>
            <span class="tile">
                <img src="${ASSETS.candies[i]}" alt="">
                ${editor && message.text.trim() ? '<span class="done-mark">✓</span>' : ''}
            </span>
            <span class="label">Конфета № ${i + 1}</span>
        </button>
    `).join('');
}

// Конструктор поздравлений
function updateProgress() {
    const count = messages.filter(message => message.text.trim()).length;
    $('count').textContent = messages[activeCandy].text.length + ' / 100';
    $('progress').textContent = `Заполнено посланий: ${count} из 6`;
    $('preview-button').disabled = !isComplete() || uploading;
    renderCandies('editor-candies', messages, true);
}

function updateEditor() {
    const message = messages[activeCandy];
    $('selected-product').textContent = 'Набор: ' + products[selectedProduct].name;
    $('message').value = message.text;
    $('photo').value = '';
    $('photo-error').textContent = '';
    $('photo-preview').hidden = !message.photo;
    if (message.photo) $('photo-preview').src = message.photo;
    else $('photo-preview').removeAttribute('src');
    $('upload-icon').hidden = Boolean(message.photo);
    $('upload-label').textContent = message.photo ? 'Заменить фото' : 'Загрузите фото';
    $('remove-photo').hidden = !message.photo;
    updateProgress();
}

$('editor-candies').addEventListener('click', event => {
    const button = event.target.closest('[data-candy]');
    if (!button) return;
    activeCandy = Number(button.dataset.candy);
    updateEditor();
});

$('message').addEventListener('input', event => {
    messages[activeCandy].text = event.target.value.slice(0, 100);
    updateProgress();
});

$('sample').addEventListener('click', () => {
    messages.forEach((message, i) => {
        if (!message.text.trim()) message.text = examples[i];
    });
    updateEditor();
});

// Загрузка фотографии с проверкой формата и размера
$('photo').addEventListener('change', async event => {
    const file = event.target.files[0];
    if (!file) return;
    const formats = ['image/jpeg', 'image/png', 'image/webp'];
    if (!formats.includes(file.type) || file.size > 10 * 1024 * 1024) {
        $('photo-error').textContent = 'Выберите JPG, PNG или WEBP до 10 МБ.';
        event.target.value = '';
        return;
    }

    const target = messages[activeCandy];
    uploading = true;
    $('photo').disabled = true;
    updateProgress();
    try {
        const bitmap = await createImageBitmap(file);
        const scale = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(bitmap.width * scale));
        canvas.height = Math.max(1, Math.round(bitmap.height * scale));
        canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        target.photo = canvas.toDataURL('image/webp', 0.88);
        bitmap.close();
        if (page === 'constructor') updateEditor();
    } catch {
        $('photo-error').textContent = 'Не удалось открыть изображение.';
    } finally {
        uploading = false;
        $('photo').disabled = false;
        updateProgress();
    }
});

$('remove-photo').addEventListener('click', () => {
    messages[activeCandy].photo = '';
    updateEditor();
});

$('preview-button').addEventListener('click', () => {
    if (isComplete() && !uploading) go('preview');
});

// Просмотр поздравления
function showStory(preview) {
    $('recipient-header').hidden = preview;
    $('preview-crumb').hidden = !preview;
    $('preview-actions').hidden = !preview;
    renderCandies('story-candies', preview ? messages : order.messages);
}

// Одна функция используется на сайте и в сохраненном поздравлении
function setupViewer(getMessages) {
    const modal = document.getElementById('modal');
    const app = document.getElementById('app');
    const closeButton = document.getElementById('close-message');
    let lastButton = null;

    function close() {
        if (modal.hidden) return;
        modal.hidden = true;
        app.inert = false;
        document.body.classList.remove('modal-open');
        lastButton?.focus();
    }

    document.getElementById('story-candies').addEventListener('click', event => {
        const button = event.target.closest('[data-candy]');
        if (!button) return;
        const i = Number(button.dataset.candy);
        const message = getMessages()[i];
        if (!message) return;
        const photo = document.getElementById('modal-photo');
        document.getElementById('modal-title').textContent = `Конфета № ${i + 1}`;
        document.getElementById('modal-text').textContent = message.text;
        photo.hidden = !message.photo;
        if (message.photo) photo.src = message.photo;
        else photo.removeAttribute('src');
        lastButton = button;
        modal.hidden = false;
        app.inert = true;
        document.body.classList.add('modal-open');
        closeButton.focus();
    });

    closeButton.addEventListener('click', close);
    document.addEventListener('keydown', event => {
        if (event.key === 'Escape') close();
    });
    window.addEventListener('hashchange', close);
}

// Оформление учебного заказа
function showSummary(id, i) {
    $(id).innerHTML = `
        <img src="${ASSETS.products[i]}" alt="${products[i].name}">
        <div><h3>${products[i].name}</h3><p>6 конфет с посланиями</p>
        <div class="price">800 ₽</div></div>
    `;
}

const form = $('order-form');
function updateDelivery() {
    const delivery = form.elements.method.value === 'delivery';
    $('address-wrap').hidden = !delivery;
    form.elements.address.required = delivery;
}
form.addEventListener('change', updateDelivery);
form.elements.phone.addEventListener('input', () => form.elements.phone.setCustomValidity(''));
form.addEventListener('submit', event => {
    event.preventDefault();
    const phone = form.elements.phone;
    const length = phone.value.replace(/\D/g, '').length;
    if (length < 10 || length > 15) {
        phone.setCustomValidity('Введите корректный номер телефона.');
        phone.reportValidity();
        return;
    }
    if (!isComplete() || uploading) return;
    order = { product: selectedProduct, messages: messages.map(message => ({ ...message })) };
    go('success');
});

// Сохранение отдельного HTML-файла для получателя
function downloadStory() {
    if (!order) return;
    renderCandies('story-candies', order.messages);
    const story = $('story-page').cloneNode(true);
    story.hidden = false;
    story.querySelector('#recipient-header').hidden = false;
    story.querySelector('#return-site').remove();
    story.querySelector('#preview-crumb').remove();
    story.querySelector('#preview-actions').remove();
    // В файл попадают только поздравления, без контактных данных покупателя.
    const data = JSON.stringify(order.messages).replace(/</g, '\\u003c');
    const modal = $('modal').cloneNode(true);
    modal.hidden = true;
    modal.querySelector('#modal-photo').removeAttribute('src');
    modal.querySelector('#modal-text').textContent = '';
    const html = `<!DOCTYPE html>
<html lang="ru"><head><meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Ваше поздравление</title><style>${EXPORT_CSS}</style></head>
<body><div id="app">${story.outerHTML}</div>${modal.outerHTML}
<script>const messages = ${data}; (${setupViewer.toString()})(() => messages);<\/script>
</body></html>`;
    const url = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'Ваше поздравление.html';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
}

$('download').addEventListener('click', downloadStory);
$('new-order').addEventListener('click', () => {
    messages = emptyMessages();
    selectedProduct = 0;
    activeCandy = 0;
    order = null;
    form.reset();
    updateDelivery();
    go('home');
});

// Запуск сайта
initCatalog();
setupViewer(() => page === 'recipient' ? order.messages : messages);
window.addEventListener('hashchange', showPage);
showPage();
