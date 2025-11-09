// 修改这里：Python Flask 后端运行在 5000 端口
const API_BASE_URL = 'http://localhost:5000/api/contacts';

// DOM元素
const contactForm = document.getElementById('contact-form');
const contactsList = document.getElementById('contacts-list');
const contactsCount = document.getElementById('contacts-count');
const birthdayList = document.getElementById('birthday-list');
const searchInput = document.getElementById('search-input');
const clearSearchBtn = document.getElementById('clear-search');
const formTitle = document.getElementById('form-title');
const submitBtn = document.getElementById('submit-btn');
const cancelBtn = document.getElementById('cancel-btn');

let isEditing = false;
let currentEditId = null;
let currentSearchKeyword = '';

// 页面加载时获取联系人列表和生日提醒
document.addEventListener('DOMContentLoaded', function() {
    loadContacts();
    loadUpcomingBirthdays();
    setupSearch();
});

// 表单提交事件
contactForm.addEventListener('submit', handleFormSubmit);

// 取消编辑事件
cancelBtn.addEventListener('click', cancelEdit);

// 设置搜索功能
function setupSearch() {
    // 搜索输入事件
    searchInput.addEventListener('input', function(e) {
        currentSearchKeyword = e.target.value.trim();
        
        if (currentSearchKeyword) {
            clearSearchBtn.style.display = 'block';
        } else {
            clearSearchBtn.style.display = 'none';
        }
        
        // 防抖处理，避免频繁请求
        clearTimeout(this.searchTimeout);
        this.searchTimeout = setTimeout(() => {
            loadContacts(currentSearchKeyword);
        }, 300);
    });
    
    // 清空搜索
    clearSearchBtn.addEventListener('click', function() {
        searchInput.value = '';
        currentSearchKeyword = '';
        clearSearchBtn.style.display = 'none';
        loadContacts();
    });
    
    // 按ESC键清空搜索
    searchInput.addEventListener('keydown', function(e) {
        if (e.key === 'Escape') {
            searchInput.value = '';
            currentSearchKeyword = '';
            clearSearchBtn.style.display = 'none';
            loadContacts();
        }
    });
}

// 处理表单提交
async function handleFormSubmit(e) {
    e.preventDefault();
    
    const contactData = {
        name: document.getElementById('name').value,
        phone: document.getElementById('phone').value,
        email: document.getElementById('email').value,
        address: document.getElementById('address').value,
        birthday: document.getElementById('birthday').value
    };

    try {
        if (isEditing) {
            await updateContact(currentEditId, contactData);
            showMessage('联系人更新成功！', 'success');
        } else {
            await addContact(contactData);
            showMessage('联系人添加成功！', 'success');
        }
        
        resetForm();
        await loadContacts(currentSearchKeyword);
        await loadUpcomingBirthdays();
    } catch (error) {
        showMessage('操作失败：' + error.message, 'error');
    }
}

// 添加联系人
async function addContact(contact) {
    const response = await fetch(API_BASE_URL, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(contact)
    });
    
    if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || '添加联系人失败');
    }
    
    return await response.json();
}

// 更新联系人
async function updateContact(id, contact) {
    const response = await fetch(`${API_BASE_URL}/${id}`, {
        method: 'PUT',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(contact)
    });
    
    if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || '更新联系人失败');
    }
    
    return await response.json();
}

// 删除联系人
async function deleteContact(id) {
    if (!confirm('确定要删除这个联系人吗？')) {
        return;
    }
    
    try {
        const response = await fetch(`${API_BASE_URL}/${id}`, {
            method: 'DELETE'
        });
        
        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error || '删除联系人失败');
        }
        
        showMessage('联系人删除成功！', 'success');
        await loadContacts(currentSearchKeyword);
        await loadUpcomingBirthdays();
    } catch (error) {
        showMessage('删除失败：' + error.message, 'error');
    }
}

// 加载联系人列表
async function loadContacts(searchKeyword = '') {
    try {
        contactsList.innerHTML = '<div class="loading">加载中...</div>';
        
        let url = API_BASE_URL;
        if (searchKeyword) {
            url += `?search=${encodeURIComponent(searchKeyword)}`;
        }
        
        const response = await fetch(url);
        if (!response.ok) {
            throw new Error('获取联系人列表失败');
        }
        
        const result = await response.json();
        displayContacts(result.data, searchKeyword);
    } catch (error) {
        contactsList.innerHTML = `<div class="error">加载失败：${error.message}</div>`;
    }
}

// 显示联系人列表
function displayContacts(contacts, searchKeyword = '') {
    if (contacts.length === 0) {
        if (searchKeyword) {
            contactsList.innerHTML = `<div class="loading">没有找到匹配"${searchKeyword}"的联系人</div>`;
        } else {
            contactsList.innerHTML = '<div class="loading">暂无联系人，请添加</div>';
        }
        contactsCount.textContent = `共 0 个联系人`;
        return;
    }
    
    contactsCount.textContent = `共 ${contacts.length} 个联系人${searchKeyword ? ` (搜索: "${searchKeyword}")` : ''}`;
    
    contactsList.innerHTML = contacts.map(contact => {
        const highlightedName = highlightText(contact.name, searchKeyword);
        const highlightedPhone = highlightText(contact.phone, searchKeyword);
        const highlightedEmail = contact.email ? highlightText(contact.email, searchKeyword) : '';
        const highlightedAddress = contact.address ? highlightText(contact.address, searchKeyword) : '';
        
        return `
        <div class="contact-item">
            <div class="contact-info">
                <h3>${highlightedName}</h3>
                <p>📞 ${highlightedPhone}</p>
                ${contact.email ? `<p>📧 ${highlightedEmail}</p>` : ''}
                ${contact.address ? `<p>📍 ${highlightedAddress}</p>` : ''}
                ${contact.birthday ? `
                    <div class="contact-birthday">
                        🎂 ${formatBirthday(contact.birthday)}
                        ${getBirthdayBadge(contact.birthday)}
                    </div>
                ` : ''}
            </div>
            <div class="contact-actions">
                <button class="edit-btn" onclick="editContact(${contact.id})">编辑</button>
                <button class="delete-btn" onclick="deleteContact(${contact.id})">删除</button>
            </div>
        </div>
        `;
    }).join('');
}

// 高亮搜索关键词
function highlightText(text, keyword) {
    if (!keyword || !text) return text;
    
    const regex = new RegExp(`(${escapeRegExp(keyword)})`, 'gi');
    return text.replace(regex, '<span class="highlight">$1</span>');
}

// 转义正则表达式特殊字符
function escapeRegExp(string) {
    return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// 格式化生日显示
function formatBirthday(birthday) {
    if (!birthday) return '';
    
    try {
        const date = new Date(birthday);
        return date.toLocaleDateString('zh-CN', {
            month: 'long',
            day: 'numeric'
        });
    } catch (e) {
        return birthday;
    }
}

// 获取生日徽章
function getBirthdayBadge(birthday) {
    if (!birthday) return '';
    
    const daysUntil = calculateDaysUntilBirthday(birthday);
    if (daysUntil === null) return '';
    
    if (daysUntil === 0) {
        return '<span class="birthday-days today">今天生日！</span>';
    } else if (daysUntil <= 7) {
        return `<span class="birthday-days soon">${daysUntil}天后</span>`;
    } else if (daysUntil <= 30) {
        return `<span class="birthday-days">${daysUntil}天后</span>`;
    }
    
    return '';
}

// 计算距离生日的天数
function calculateDaysUntilBirthday(birthdayStr) {
    try {
        const birthday = new Date(birthdayStr);
        const today = new Date();
        
        // 今年的生日
        const thisYearBirthday = new Date(today.getFullYear(), birthday.getMonth(), birthday.getDate());
        
        // 如果今年的生日已经过了，计算明年的生日
        if (thisYearBirthday < today) {
            thisYearBirthday.setFullYear(today.getFullYear() + 1);
        }
        
        // 计算天数差
        const daysUntil = Math.ceil((thisYearBirthday - today) / (1000 * 60 * 60 * 24));
        return daysUntil;
    } catch (e) {
        return null;
    }
}

// 加载即将过生日的联系人
async function loadUpcomingBirthdays() {
    try {
        birthdayList.innerHTML = '<div class="loading">加载中...</div>';
        
        const response = await fetch(`${API_BASE_URL}/upcoming-birthdays?days=60`);
        if (!response.ok) {
            throw new Error('获取生日提醒失败');
        }
        
        const result = await response.json();
        displayUpcomingBirthdays(result.data);
    } catch (error) {
        birthdayList.innerHTML = `<div class="error">加载生日提醒失败：${error.message}</div>`;
    }
}

// 显示即将过生日的联系人
function displayUpcomingBirthdays(contacts) {
    // 过滤掉没有生日或生日较远的联系人
    const upcomingContacts = contacts.filter(contact => 
        contact.birthday && contact.days_until_birthday !== null && contact.days_until_birthday <= 60
    );
    
    if (upcomingContacts.length === 0) {
        birthdayList.innerHTML = '<div class="no-birthdays">未来60天内没有即将过生日的联系人</div>';
        return;
    }
    
    birthdayList.innerHTML = upcomingContacts.map(contact => {
        const daysUntil = contact.days_until_birthday;
        let daysText = '';
        let daysClass = 'birthday-days';
        
        if (daysUntil === 0) {
            daysText = '今天生日！';
            daysClass += ' today';
        } else if (daysUntil === 1) {
            daysText = '明天生日';
            daysClass += ' soon';
        } else if (daysUntil <= 7) {
            daysText = `${daysUntil}天后`;
            daysClass += ' soon';
        } else {
            daysText = `${daysUntil}天后`;
        }
        
        return `
        <div class="birthday-item">
            <div class="birthday-info">
                <h4>${contact.name}</h4>
                <p>🎂 ${formatBirthdayDisplay(contact.birthday)}</p>
            </div>
            <div class="${daysClass}">${daysText}</div>
        </div>
        `;
    }).join('');
}

// 格式化生日显示（用于生日提醒）
function formatBirthdayDisplay(birthday) {
    if (!birthday) return '';
    
    try {
        const date = new Date(birthday);
        return date.toLocaleDateString('zh-CN', {
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        });
    } catch (e) {
        return birthday;
    }
}

// 编辑联系人
async function editContact(id) {
    try {
        const response = await fetch(`${API_BASE_URL}/${id}`);
        if (!response.ok) {
            throw new Error('获取联系人信息失败');
        }
        
        const result = await response.json();
        const contact = result.data;
        
        // 填充表单
        document.getElementById('contact-id').value = contact.id;
        document.getElementById('name').value = contact.name;
        document.getElementById('phone').value = contact.phone;
        document.getElementById('email').value = contact.email || '';
        document.getElementById('address').value = contact.address || '';
        document.getElementById('birthday').value = contact.birthday || '';
        
        // 切换到编辑模式
        isEditing = true;
        currentEditId = contact.id;
        formTitle.textContent = '编辑联系人';
        submitBtn.textContent = '更新联系人';
        cancelBtn.style.display = 'inline-block';
        
        // 滚动到表单
        document.querySelector('.form-section').scrollIntoView({ behavior: 'smooth' });
    } catch (error) {
        showMessage('编辑失败：' + error.message, 'error');
    }
}

// 取消编辑
function cancelEdit() {
    resetForm();
}

// 重置表单
function resetForm() {
    contactForm.reset();
    isEditing = false;
    currentEditId = null;
    formTitle.textContent = '添加新联系人';
    submitBtn.textContent = '添加联系人';
    cancelBtn.style.display = 'none';
}

// 显示消息
function showMessage(message, type) {
    const messageDiv = document.createElement('div');
    messageDiv.className = type;
    messageDiv.textContent = message;
    
    const formSection = document.querySelector('.form-section');
    formSection.insertBefore(messageDiv, formSection.firstChild);
    
    setTimeout(() => {
        messageDiv.remove();
    }, 3000);
}