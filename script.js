class TodoApp {
    constructor() {
        this.todos = JSON.parse(localStorage.getItem('todos')) || [];
        this.activeFilters = new Set(['all']); // 当前激活的过滤器
        this.searchTerm = '';
        this.sortBy = 'created';
        this.sortOrder = 'desc'; // 'asc' 或 'desc'
        this.init();
    }

    init() {
        this.bindEvents();
        this.setDefaultDateTime();
        this.render();
        this.updateStats();
        this.updateSortIndicators();

        // 优化过期检查机制：每10分钟检查一次，并在页面加载时立即检查
        this.checkOverdueTodos(); // 立即检查
        setInterval(() => this.checkOverdueTodos(), 10 * 60 * 1000); // 每10分钟检查
    }

    bindEvents() {
        const todoInput = document.getElementById('todoInput');
        const todoDateTime = document.getElementById('todoDateTime');
        const todoImportant = document.getElementById('todoImportant');
        const todoUrgent = document.getElementById('todoUrgent');
        const todoCategory = document.getElementById('todoCategory');
        const addBtn = document.getElementById('addBtn');
        const searchInput = document.getElementById('searchInput');
        const selectAll = document.getElementById('selectAll');
        const filterCheckboxes = document.querySelectorAll('.filter-checkbox input');
        const clearCompleted = document.getElementById('clearCompleted');
        const clearOverdue = document.getElementById('clearOverdue');
        const clearAll = document.getElementById('clearAll');
        const sortableHeaders = document.querySelectorAll('.header-cell.sortable');

        addBtn.addEventListener('click', () => this.addTodo());
        todoInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.addTodo();
        });

        searchInput.addEventListener('input', (e) => {
            this.searchTerm = e.target.value.toLowerCase();
            this.render();
        });

        selectAll.addEventListener('change', (e) => {
            this.selectAllTodos(e.target.checked);
        });

        // 表头排序事件
        sortableHeaders.forEach(header => {
            header.addEventListener('click', () => {
                const sortField = header.dataset.sort;
                this.handleTableSort(sortField);
            });
        });

        // 多选过滤器事件
        filterCheckboxes.forEach(checkbox => {
            checkbox.addEventListener('change', (e) => {
                this.handleFilterChange(e.target);
            });
        });

        clearCompleted.addEventListener('click', () => this.clearCompleted());
        clearOverdue.addEventListener('click', () => this.clearOverdue());
        clearAll.addEventListener('click', () => this.clearAll());
    }

    handleFilterChange(changedCheckbox) {
        const filterValue = changedCheckbox.dataset.filter;

        if (filterValue === 'all') {
            // "全部"过滤器的特殊处理
            if (changedCheckbox.checked) {
                // 勾选"全部"时，清除其他所有过滤器
                this.activeFilters.clear();
                this.activeFilters.add('all');
                document.querySelectorAll('.filter-checkbox input:not([data-filter="all"])').forEach(cb => {
                    cb.checked = false;
                });
            } else {
                // 取消勾选"全部"时，默认勾选一些基本过滤器
                this.activeFilters.delete('all');
                if (this.activeFilters.size === 0) {
                    this.activeFilters.add('pending');
                    document.querySelector('.filter-checkbox input[data-filter="pending"]').checked = true;
                }
            }
        } else {
            // 其他过滤器的处理
            if (changedCheckbox.checked) {
                this.activeFilters.add(filterValue);
                // 勾选其他过滤器时，取消"全部"
                this.activeFilters.delete('all');
                document.querySelector('.filter-checkbox input[data-filter="all"]').checked = false;
            } else {
                this.activeFilters.delete(filterValue);
                // 如果没有过滤器被选中，默认选中"全部"
                if (this.activeFilters.size === 0) {
                    this.activeFilters.add('all');
                    document.querySelector('.filter-checkbox input[data-filter="all"]').checked = true;
                }
            }
        }

        this.render();
    }

    handleTableSort(sortField) {
        if (this.sortBy === sortField) {
            this.sortOrder = this.sortOrder === 'asc' ? 'desc' : 'asc';
        } else {
            this.sortBy = sortField;
            this.sortOrder = 'asc'; // 新字段默认升序
        }
        this.updateSortIndicators();
        this.render();
    }

    updateSortIndicators() {
        // 清除所有排序指示器
        document.querySelectorAll('.sort-indicator').forEach(indicator => {
            indicator.className = 'sort-indicator';
        });

        // 设置当前排序字段的指示器
        const currentHeader = document.querySelector(`.header-cell[data-sort="${this.sortBy}"] .sort-indicator`);
        if (currentHeader) {
            currentHeader.className = `sort-indicator ${this.sortOrder}`;
            currentHeader.textContent = this.sortOrder === 'asc' ? '↑' : '↓';
        }
    }

    selectAllTodos(checked) {
        const filteredTodos = this.getFilteredTodos();
        filteredTodos.forEach(todo => {
            const todoElement = document.querySelector(`[data-id="${todo.id}"] .todo-checkbox`);
            if (todoElement && todoElement.checked !== checked) {
                todoElement.checked = checked;
                this.toggleTodo(todo.id);
            }
        });
    }

    setDefaultDateTime() {
        const now = new Date();
        now.setHours(now.getHours() + 24);
        const dateTimeString = now.toISOString().slice(0, 16);
        document.getElementById('todoDateTime').value = dateTimeString;
    }

    addTodo() {
        const input = document.getElementById('todoInput');
        const dateTimeInput = document.getElementById('todoDateTime');
        const importantInput = document.getElementById('todoImportant');
        const urgentInput = document.getElementById('todoUrgent');
        const categoryInput = document.getElementById('todoCategory');

        const text = input.value.trim();
        const dateTime = dateTimeInput.value;
        const isImportant = importantInput.checked;
        const isUrgent = urgentInput.checked;
        const category = categoryInput.value;

        if (text === '') {
            this.showMessage('请输入任务内容', 'error');
            return;
        }

        const todo = {
            id: Date.now(),
            text: text,
            completed: false,
            dateTime: dateTime || null,
            isImportant: isImportant,
            isUrgent: isUrgent,
            category: category,
            createdAt: new Date().toISOString()
        };

        this.todos.unshift(todo);
        this.saveTodos();
        this.render();
        this.updateStats();

        // 重置表单
        input.value = '';
        this.setDefaultDateTime();
        importantInput.checked = false;
        urgentInput.checked = false;
        categoryInput.value = '';

        this.showMessage('任务添加成功！', 'success');
    }

    toggleTodo(id) {
        const todo = this.todos.find(t => t.id === id);
        if (todo) {
            todo.completed = !todo.completed;
            this.saveTodos();
            this.render();
            this.updateStats();
        }
    }

    editTodo(id) {
        const todo = this.todos.find(t => t.id === id);
        if (todo) {
            this.showEditDialog(todo);
        }
    }

    showEditDialog(todo) {
        // 创建编辑对话框
        const dialog = document.createElement('div');
        dialog.className = 'edit-dialog';
        dialog.style.cssText = `
            position: fixed;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            background: white;
            padding: 30px;
            border-radius: 15px;
            box-shadow: 0 10px 30px rgba(0, 0, 0, 0.3);
            z-index: 1000;
            min-width: 500px;
            animation: fadeIn 0.3s ease;
        `;

        dialog.innerHTML = `
            <h3 style="margin-bottom: 20px; color: #333;">编辑任务</h3>

            <div class="edit-tabs">
                <button class="tab-btn active" data-tab="basic">基本信息</button>
                <button class="tab-btn" data-tab="time">时间设置</button>
            </div>

            <div class="tab-content active" id="basic-tab">
                <div class="form-group">
                    <label>任务内容:</label>
                    <input type="text" id="editTodoText" value="${this.escapeHtml(todo.text)}">
                </div>
                <div class="priority-edit-group">
                    <label>
                        <input type="checkbox" id="editTodoImportant" ${todo.isImportant ? 'checked' : ''}>
                        <span>重要</span>
                    </label>
                    <label>
                        <input type="checkbox" id="editTodoUrgent" ${todo.isUrgent ? 'checked' : ''}>
                        <span>紧急</span>
                    </label>
                </div>
                <div class="form-group">
                    <label>分类:</label>
                    <select id="editTodoCategory">
                        <option value="" ${!todo.category ? 'selected' : ''}>无分类</option>
                        <option value="work" ${todo.category === 'work' ? 'selected' : ''}>💼 工作</option>
                        <option value="life" ${todo.category === 'life' ? 'selected' : ''}>🏠 生活</option>
                        <option value="study" ${todo.category === 'study' ? 'selected' : ''}>📚 学习</option>
                        <option value="health" ${todo.category === 'health' ? 'selected' : ''}>💪 健康</option>
                        <option value="other" ${todo.category === 'other' ? 'selected' : ''}>🎯 其他</option>
                    </select>
                </div>
            </div>

            <div class="tab-content" id="time-tab">
                <div class="form-group">
                    <label>截止时间:</label>
                    <input type="datetime-local" id="editTodoDateTime" value="${todo.dateTime || ''}">
                    <div class="checkbox-group">
                        <input type="checkbox" id="clearDateTime" style="margin: 0;">
                        <label for="clearDateTime" style="margin: 0; font-weight: normal;">清除截止时间</label>
                    </div>
                </div>
            </div>

            <div style="display: flex; gap: 10px; justify-content: flex-end; margin-top: 20px;">
                <button id="cancelEdit" style="padding: 10px 20px; border: 1px solid #ddd; background: white; border-radius: 8px; cursor: pointer;">取消</button>
                <button id="saveEdit" style="padding: 10px 20px; background: #4CAF50; color: white; border: none; border-radius: 8px; cursor: pointer;">保存</button>
            </div>
        `;

        // 添加背景遮罩
        const overlay = document.createElement('div');
        overlay.className = 'edit-overlay';
        overlay.style.cssText = `
            position: fixed;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            background: rgba(0, 0, 0, 0.5);
            z-index: 999;
            animation: fadeIn 0.3s ease;
        `;

        document.body.appendChild(overlay);
        document.body.appendChild(dialog);

        // 添加CSS动画
        const style = document.createElement('style');
        style.textContent = `
            @keyframes fadeIn {
                from { opacity: 0; }
                to { opacity: 1; }
            }
            @keyframes fadeOut {
                from { opacity: 1; }
                to { opacity: 0; }
            }
        `;
        document.head.appendChild(style);

        // 绑定事件
        const textInput = document.getElementById('editTodoText');
        const importantInput = document.getElementById('editTodoImportant');
        const urgentInput = document.getElementById('editTodoUrgent');
        const categoryInput = document.getElementById('editTodoCategory');
        const dateTimeInput = document.getElementById('editTodoDateTime');
        const clearCheckbox = document.getElementById('clearDateTime');
        const saveBtn = document.getElementById('saveEdit');
        const cancelBtn = document.getElementById('cancelEdit');
        const tabBtns = dialog.querySelectorAll('.tab-btn');

        // 标签页切换
        tabBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                tabBtns.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');

                dialog.querySelectorAll('.tab-content').forEach(content => {
                    content.classList.remove('active');
                });

                const tabName = btn.dataset.tab;
                document.getElementById(`${tabName}-tab`).classList.add('active');
            });
        });

        clearCheckbox.addEventListener('change', (e) => {
            if (e.target.checked) {
                dateTimeInput.value = '';
                dateTimeInput.disabled = true;
            } else {
                dateTimeInput.disabled = false;
                if (!dateTimeInput.value) {
                    const now = new Date();
                    now.setHours(now.getHours() + 24);
                    dateTimeInput.value = now.toISOString().slice(0, 16);
                }
            }
        });

        if (!todo.dateTime) {
            clearCheckbox.checked = true;
            dateTimeInput.disabled = true;
        }

        const saveEdit = () => {
            const newText = textInput.value.trim();
            if (newText === '') {
                this.showMessage('请输入任务内容', 'error');
                return;
            }

            const newDateTime = clearCheckbox.checked ? null : dateTimeInput.value;

            todo.text = newText;
            todo.isImportant = importantInput.checked;
            todo.isUrgent = urgentInput.checked;
            todo.category = categoryInput.value;
            todo.dateTime = newDateTime;

            this.saveTodos();
            this.render();
            this.updateStats();
            this.closeEditDialog(dialog, overlay, style);
            this.showMessage('任务更新成功！', 'success');
        };

        const closeDialog = () => {
            this.closeEditDialog(dialog, overlay, style);
        };

        saveBtn.addEventListener('click', saveEdit);
        cancelBtn.addEventListener('click', closeDialog);
        overlay.addEventListener('click', closeDialog);

        textInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') saveEdit();
        });

        textInput.focus();
        textInput.select();
    }

    closeEditDialog(dialog, overlay, style) {
        dialog.style.animation = 'fadeOut 0.3s ease';
        overlay.style.animation = 'fadeOut 0.3s ease';

        setTimeout(() => {
            if (document.body.contains(dialog)) document.body.removeChild(dialog);
            if (document.body.contains(overlay)) document.body.removeChild(overlay);
            if (document.head.contains(style)) document.head.removeChild(style);
        }, 300);
    }

    async deleteTodo(id) {
        const todo = this.todos.find(t => t.id === id);
        if (!todo) return;

        // 创建确认对话框
        const confirmed = await this.showConfirmDialog(
            '确认删除',
            `确定要删除任务"${todo.text}"吗？\n此操作不可撤销。`,
            '删除',
            '取消'
        );

        if (confirmed) {
            const todoElement = document.querySelector(`[data-id="${id}"]`);
            if (todoElement) {
                todoElement.classList.add('removing');
                setTimeout(() => {
                    this.todos = this.todos.filter(t => t.id !== id);
                    this.saveTodos();
                    this.render();
                    this.updateStats();
                    this.showMessage('任务删除成功！', 'success');
                }, 300);
            }
        }
    }

    clearCompleted() {
        const completedCount = this.todos.filter(t => t.completed).length;
        if (completedCount === 0) {
            this.showMessage('没有已完成的任务', 'info');
            return;
        }

        if (confirm(`确定要清除 ${completedCount} 个已完成的任务吗？`)) {
            this.todos = this.todos.filter(t => !t.completed);
            this.saveTodos();
            this.render();
            this.updateStats();
            this.showMessage(`已清除 ${completedCount} 个任务`, 'success');
        }
    }

    clearOverdue() {
        const overdueCount = this.getOverdueTodos().length;
        if (overdueCount === 0) {
            this.showMessage('没有已过期的任务', 'info');
            return;
        }

        if (confirm(`确定要清除 ${overdueCount} 个已过期的任务吗？`)) {
            const now = new Date();
            this.todos = this.todos.filter(t => !t.dateTime || new Date(t.dateTime) >= now || t.completed);
            this.saveTodos();
            this.render();
            this.updateStats();
            this.showMessage(`已清除 ${overdueCount} 个过期任务`, 'success');
        }
    }

    clearAll() {
        if (this.todos.length === 0) {
            this.showMessage('没有任务可清除', 'info');
            return;
        }

        if (confirm(`确定要清除所有 ${this.todos.length} 个任务吗？`)) {
            this.todos = [];
            this.saveTodos();
            this.render();
            this.updateStats();
            this.showMessage('所有任务已清除', 'success');
        }
    }

    checkOverdueTodos() {
        let hasChanges = false;
        const now = new Date();

        this.todos.forEach(todo => {
            if (todo.dateTime && new Date(todo.dateTime) < now && !todo.completed) {
                // 检查是否需要通知用户有过期任务
                if (!todo.notified) {
                    this.showMessage(`任务 "${todo.text}" 已过期！`, 'error');
                    todo.notified = true;
                    hasChanges = true;
                }
            }
        });

        if (hasChanges) {
            this.saveTodos();
            this.render();
            this.updateStats();
        }
    }

    getOverdueTodos() {
        const now = new Date();
        return this.todos.filter(t =>
            t.dateTime &&
            new Date(t.dateTime) < now &&
            !t.completed
        );
    }

    getFilteredTodos() {
        let filtered = [...this.todos];

        // 搜索过滤
        if (this.searchTerm) {
            filtered = filtered.filter(t =>
                t.text.toLowerCase().includes(this.searchTerm)
            );
        }

        // 多选过滤器
        filtered = filtered.filter(todo => {
            // 如果选中了"全部"，返回所有
            if (this.activeFilters.has('all')) {
                return true;
            }

            // 检查是否匹配任何激活的过滤器
            return Array.from(this.activeFilters).some(filter => {
                switch (filter) {
                    case 'completed':
                        return todo.completed;
                    case 'pending':
                        return !todo.completed;
                    case 'overdue':
                        return this.isOverdue(todo);
                    case 'urgentImportant':
                        return todo.isImportant && todo.isUrgent;
                    case 'urgentOnly':
                        return !todo.isImportant && todo.isUrgent;
                    case 'importantOnly':
                        return todo.isImportant && !todo.isUrgent;
                    case 'work':
                    case 'life':
                    case 'study':
                    case 'health':
                    case 'other':
                        return todo.category === filter;
                    default:
                        return false;
                }
            });
        });

        // 排序
        filtered.sort((a, b) => {
            let result;
            switch (this.sortBy) {
                case 'content':
                    result = a.text.localeCompare(b.text, 'zh-CN');
                    break;
                case 'priority':
                    const getPriorityValue = (todo) => {
                        if (todo.isImportant && todo.isUrgent) return 0;
                        if (todo.isImportant && !todo.isUrgent) return 1;
                        if (!todo.isImportant && todo.isUrgent) return 2;
                        return 3; // 既不重要也不紧急
                    };
                    result = getPriorityValue(a) - getPriorityValue(b);
                    break;
                case 'deadline':
                    if (!a.dateTime) return 1;
                    if (!b.dateTime) return -1;
                    result = new Date(a.dateTime) - new Date(b.dateTime);
                    break;
                case 'category':
                    result = (a.category || '').localeCompare(b.category || '');
                    break;
                case 'created':
                default:
                    result = new Date(a.createdAt) - new Date(b.createdAt);
                    break;
            }
            return this.sortOrder === 'asc' ? result : -result;
        });

        return filtered;
    }

    isOverdue(todo) {
        if (!todo.dateTime || todo.completed) return false;
        return new Date(todo.dateTime) < new Date();
    }

    getPriorityBadge(todo) {
        if (todo.isImportant && todo.isUrgent) return '重要且紧急';
        if (todo.isImportant && !todo.isUrgent) return '重要';
        if (!todo.isImportant && todo.isUrgent) return '紧急';
        return '普通';
    }

    getPriorityClass(todo) {
        if (todo.isImportant && todo.isUrgent) return 'urgentImportant';
        if (todo.isImportant && !todo.isUrgent) return 'importantOnly';
        if (!todo.isImportant && todo.isUrgent) return 'urgentOnly';
        return 'normal';
    }

    getCategoryLabel(category) {
        const labels = {
            work: '工作',
            life: '生活',
            study: '学习',
            health: '健康',
            other: '其他'
        };
        return labels[category] || '';
    }

    formatDateTime(dateTimeString) {
        if (!dateTimeString) return '无截止时间';

        const date = new Date(dateTimeString);
        const now = new Date();
        const isOverdue = date < now;

        const options = {
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit'
        };

        let formatted = date.toLocaleString('zh-CN', options);

        if (isOverdue) {
            formatted = '⚠️ ' + formatted;
        }

        return formatted;
    }

    formatCreatedTime(createdAtString) {
        const date = new Date(createdAtString);
        const now = new Date();
        const diffMs = now - date;
        const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

        if (diffDays === 0) {
            const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
            if (diffHours === 0) {
                const diffMinutes = Math.floor(diffMs / (1000 * 60));
                return diffMinutes <= 1 ? '刚刚' : `${diffMinutes}分钟前`;
            }
            return `${diffHours}小时前`;
        } else if (diffDays === 1) {
            return '昨天';
        } else if (diffDays < 7) {
            return `${diffDays}天前`;
        } else {
            const options = {
                month: '2-digit',
                day: '2-digit'
            };
            return date.toLocaleString('zh-CN', options);
        }
    }

    render() {
        const todoList = document.getElementById('todoList');
        const filteredTodos = this.getFilteredTodos();

        if (filteredTodos.length === 0) {
            const emptyMessage = this.searchTerm ?
                '没有找到匹配的任务' :
                '暂无任务';

            todoList.innerHTML = `<div class="empty-message">${emptyMessage}</div>`;
            return;
        }

        todoList.innerHTML = filteredTodos.map(todo => {
            const isOverdue = this.isOverdue(todo);
            const statusClasses = [
                todo.completed ? 'completed' : '',
                isOverdue ? 'overdue' : '',
                `priority-${this.getPriorityClass(todo)}`,
                todo.category ? `category-${todo.category}` : ''
            ].filter(Boolean).join(' ');

            return `
                <div class="todo-item ${statusClasses}" data-id="${todo.id}">
                    <div class="cell cell-checkbox-cell">
                        <input type="checkbox"
                               class="todo-checkbox"
                               ${todo.completed ? 'checked' : ''}
                               onchange="app.toggleTodo(${todo.id})">
                    </div>
                    <div class="cell cell-content-cell">
                        <div class="todo-text ${todo.completed ? 'completed' : ''}">${this.escapeHtml(todo.text)}</div>
                    </div>
                    <div class="cell cell-priority-cell">
                        ${this.getPriorityBadge(todo) !== '普通' ?
                            `<span class="priority-badge priority-badge-${this.getPriorityClass(todo)}">${this.getPriorityBadge(todo)}</span>` :
                            '<span class="priority-badge priority-badge-normal">普通</span>'
                        }
                    </div>
                    <div class="cell cell-category-cell">
                        ${todo.category ?
                            `<span class="category-badge category-badge-${todo.category}">${this.getCategoryLabel(todo.category)}</span>` :
                            '-'
                        }
                    </div>
                    <div class="cell cell-deadline-cell ${isOverdue ? 'overdue' : ''}">
                        ${this.formatDateTime(todo.dateTime)}
                    </div>
                    <div class="cell cell-created-cell">
                        ${this.formatCreatedTime(todo.createdAt)}
                    </div>
                    <div class="cell cell-actions-cell">
                        <button class="edit-btn" onclick="app.editTodo(${todo.id})">编辑</button>
                        <button class="delete-btn" onclick="app.deleteTodo(${todo.id})">删除</button>
                    </div>
                </div>
            `;
        }).join('');
    }

    updateStats() {
        const totalCount = document.getElementById('totalCount');
        const completedCount = document.getElementById('completedCount');
        const pendingCount = document.getElementById('pendingCount');
        const overdueCount = document.getElementById('overdueCount');

        const total = this.todos.length;
        const completed = this.todos.filter(t => t.completed).length;
        const pending = total - completed;
        const overdue = this.getOverdueTodos().length;

        totalCount.textContent = `总计: ${total}`;
        completedCount.textContent = `已完成: ${completed}`;
        pendingCount.textContent = `待完成: ${pending}`;
        overdueCount.textContent = `已过期: ${overdue}`;

        if (overdue > 0) {
            overdueCount.style.background = '#ffebee';
            overdueCount.style.color = '#f44336';
        } else {
            overdueCount.style.background = 'white';
            overdueCount.style.color = '#333';
        }
    }

    saveTodos() {
        localStorage.setItem('todos', JSON.stringify(this.todos));
    }

    showMessage(message, type = 'info') {
        const messageDiv = document.createElement('div');
        messageDiv.className = `message ${type}`;
        messageDiv.textContent = message;
        messageDiv.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            padding: 15px 20px;
            border-radius: 8px;
            color: white;
            font-weight: bold;
            z-index: 1000;
            transform: translateX(100%);
            transition: transform 0.3s ease;
        `;

        const colors = {
            success: '#4CAF50',
            error: '#f44336',
            info: '#2196F3'
        };

        messageDiv.style.background = colors[type] || colors.info;
        document.body.appendChild(messageDiv);

        setTimeout(() => {
            messageDiv.style.transform = 'translateX(0)';
        }, 100);

        setTimeout(() => {
            messageDiv.style.transform = 'translateX(100%)';
            setTimeout(() => {
                if (document.body.contains(messageDiv)) {
                    document.body.removeChild(messageDiv);
                }
            }, 300);
        }, 3000);
    }

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    showConfirmDialog(title, message, confirmText, cancelText) {
        // 创建确认对话框
        const dialog = document.createElement('div');
        dialog.style.cssText = `
            position: fixed;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            background: white;
            padding: 30px;
            border-radius: 15px;
            box-shadow: 0 10px 30px rgba(0, 0, 0, 0.3);
            z-index: 1000;
            min-width: 400px;
            max-width: 500px;
            animation: fadeIn 0.3s ease;
        `;

        dialog.innerHTML = `
            <h3 style="margin-bottom: 15px; color: #f44336; font-size: 18px;">${title}</h3>
            <p style="margin-bottom: 25px; color: #333; line-height: 1.5; white-space: pre-line;">${message}</p>
            <div style="display: flex; gap: 10px; justify-content: flex-end;">
                <button id="confirmCancel" style="padding: 10px 20px; border: 1px solid #ddd; background: white; border-radius: 8px; cursor: pointer; font-size: 14px;">${cancelText}</button>
                <button id="confirmOk" style="padding: 10px 20px; background: #f44336; color: white; border: none; border-radius: 8px; cursor: pointer; font-size: 14px; font-weight: bold;">${confirmText}</button>
            </div>
        `;

        // 添加背景遮罩
        const overlay = document.createElement('div');
        overlay.style.cssText = `
            position: fixed;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            background: rgba(0, 0, 0, 0.5);
            z-index: 999;
            animation: fadeIn 0.3s ease;
        `;

        document.body.appendChild(overlay);
        document.body.appendChild(dialog);

        // 添加CSS动画
        const style = document.createElement('style');
        style.textContent = `
            @keyframes fadeIn {
                from { opacity: 0; }
                to { opacity: 1; }
            }
            @keyframes fadeOut {
                from { opacity: 1; }
                to { opacity: 0; }
            }
        `;
        document.head.appendChild(style);

        return new Promise((resolve) => {
            const confirmBtn = document.getElementById('confirmOk');
            const cancelBtn = document.getElementById('confirmCancel');

            const handleConfirm = () => {
                this.closeConfirmDialog(dialog, overlay, style);
                resolve(true);
            };

            const handleCancel = () => {
                this.closeConfirmDialog(dialog, overlay, style);
                resolve(false);
            };

            confirmBtn.addEventListener('click', handleConfirm);
            cancelBtn.addEventListener('click', handleCancel);
            overlay.addEventListener('click', handleCancel);

            // 键盘事件
            const handleKeydown = (e) => {
                if (e.key === 'Enter') {
                    handleConfirm();
                } else if (e.key === 'Escape') {
                    handleCancel();
                }
            };
            document.addEventListener('keydown', handleKeydown);

            // 清理函数
            setTimeout(() => {
                document.removeEventListener('keydown', handleKeydown);
            }, 10000); // 10秒后自动清理监听器
        });
    }

    closeConfirmDialog(dialog, overlay, style) {
        dialog.style.animation = 'fadeOut 0.3s ease';
        overlay.style.animation = 'fadeOut 0.3s ease';

        setTimeout(() => {
            if (document.body.contains(dialog)) document.body.removeChild(dialog);
            if (document.body.contains(overlay)) document.body.removeChild(overlay);
            if (document.head.contains(style)) document.head.removeChild(style);
        }, 300);
    }
}

const app = new TodoApp();