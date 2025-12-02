// DOM Elements
const loginForm = document.getElementById('loginForm');
const mssvInput = document.getElementById('mssv');
const loginBtn = document.getElementById('loginBtn');
const messageDiv = document.getElementById('message');

// Biến lưu danh sách users
let users = [];

// Hàm tải danh sách users từ file JSON
async function loadUsers() {
    try {
        const response = await fetch('users.json');
        if (!response.ok) {
            throw new Error('Không thể tải file users.json');
        }
        const data = await response.json();
        users = data.users;
        console.log('Đã tải danh sách users:', users.length);
    } catch (error) {
        console.error('Lỗi khi tải users:', error);
        showMessage('Không thể tải danh sách người dùng. Vui lòng thử lại sau.', false);
    }
}

// Hàm xác thực MSSV
function authenticateMSSV(mssv) {
    const trimmedMSSV = mssv.trim();
    
    // Kiểm tra độ dài tối thiểu
    if (trimmedMSSV.length < 3) {
        return { 
            success: false, 
            message: 'MSSV phải có ít nhất 3 ký tự!' 
        };
    }
    
    // Tìm user trong danh sách
    const user = users.find(u => u.mssv === trimmedMSSV);
    
    if (user) {
        return { 
            success: true, 
            message: `✅ <strong>Đăng nhập thành công!</strong><br>
                     👤 <strong>${user.name}</strong><br>
                     🆔 MSSV: <strong>${user.mssv}</strong><br>
                     🎯 Vai trò: ${user.role}<br>
                     <br>⏳ Chuyển hướng đến máy tính...`,
            user: user
        };
    } else {
        // Kiểm tra nếu MSSV gần đúng
        const similarUsers = users.filter(u => 
            u.mssv.includes(trimmedMSSV) || 
            trimmedMSSV.includes(u.mssv)
        );
        
        let errorMessage = '❌ <strong>MSSV không hợp lệ!</strong> Vui lòng kiểm tra lại.';
        
        if (similarUsers.length > 0 && similarUsers.length <= 3) {
            errorMessage += '<br><br>Có thể bạn muốn nhập:';
            similarUsers.forEach(similar => {
                errorMessage += `<br>• ${similar.mssv} - ${similar.name}`;
            });
        }
        
        return { 
            success: false, 
            message: errorMessage
        };
    }
}

// Hàm hiển thị thông báo
function showMessage(message, isSuccess = false) {
    // Tạo message div nếu chưa có
    if (!messageDiv) {
        const div = document.createElement('div');
        div.id = 'message';
        div.className = `message ${isSuccess ? 'success' : 'error'}`;
        div.innerHTML = message;
        div.style.display = 'block';
        
        // Thêm vào sau form
        loginForm.appendChild(div);
        
        // Tự động ẩn sau 5 giây
        setTimeout(() => {
            div.style.opacity = '0';
            setTimeout(() => {
                div.remove();
            }, 500);
        }, 5000);
        return;
    }
    
    messageDiv.innerHTML = message;
    messageDiv.className = `message ${isSuccess ? 'success' : 'error'}`;
    messageDiv.style.display = 'block';
    
    // Ẩn thông báo sau 5 giây
    setTimeout(() => {
        messageDiv.style.opacity = '0';
        setTimeout(() => {
            messageDiv.style.display = 'none';
            messageDiv.style.opacity = '1';
        }, 500);
    }, 5000);
}

// Hàm chuyển hướng đến calculator.html
function redirectToCalculator(user) {
    // Lưu thông tin user vào localStorage để sử dụng ở trang calculator
    localStorage.setItem('currentUser', JSON.stringify(user));
    localStorage.setItem('lastLogin', new Date().toISOString());
    
    // Cập nhật số lần đăng nhập
    updateLoginStats(user.mssv);
    
    // Chờ 2 giây để hiển thị thông báo thành công
    console.log('Chuyển hướng đến calculator.html trong 2 giây...');
    
    setTimeout(() => {
        window.location.href = 'calculator.html';
    }, 2000);
}

// Hàm cập nhật thống kê đăng nhập
function updateLoginStats(mssv) {
    let stats = JSON.parse(localStorage.getItem('loginStats') || '{}');
    
    if (!stats[mssv]) {
        stats[mssv] = {
            count: 0,
            firstLogin: new Date().toISOString(),
            lastLogin: new Date().toISOString()
        };
    }
    
    stats[mssv].count++;
    stats[mssv].lastLogin = new Date().toISOString();
    
    localStorage.setItem('loginStats', JSON.stringify(stats));
    
    console.log(`Thống kê đăng nhập MSSV ${mssv}:`, stats[mssv]);
}

// Hàm xử lý đăng nhập
function handleLogin(e) {
    e.preventDefault();
    
    const mssv = mssvInput.value;
    
    // Kiểm tra nếu chưa tải xong danh sách users
    if (users.length === 0) {
        showMessage('⏳ Hệ thống đang tải dữ liệu. Vui lòng thử lại sau.', false);
        return;
    }
    
    // Thêm hiệu ứng loading
    if (loginBtn) {
        loginBtn.classList.add('loading');
        loginBtn.disabled = true;
        loginBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Đang xác thực...';
    }
    
    // Giả lập delay xác thực
    setTimeout(() => {
        const result = authenticateMSSV(mssv);
        
        if (result.success) {
            showMessage(result.message, true);
            console.log('Đăng nhập thành công:', result.user);
            
            // Chuyển hướng đến calculator.html
            redirectToCalculator(result.user);
        } else {
            showMessage(result.message, false);
            
            // Hiệu ứng shake cho input khi sai
            mssvInput.classList.add('shake');
            setTimeout(() => {
                mssvInput.classList.remove('shake');
                mssvInput.focus();
                mssvInput.select();
            }, 500);
            
            // Khôi phục nút đăng nhập
            if (loginBtn) {
                loginBtn.classList.remove('loading');
                loginBtn.disabled = false;
                loginBtn.innerHTML = '<i class="fas fa-sign-in-alt"></i> Đăng nhập';
            }
        }
    }, 1000);
}

// Hàm kiểm tra trạng thái đăng nhập
function checkLoginStatus() {
    const currentUser = localStorage.getItem('currentUser');
    
    if (currentUser) {
        const user = JSON.parse(currentUser);
        const lastLogin = localStorage.getItem('lastLogin');
        
        // Hiển thị thông tin user đã đăng nhập
        mssvInput.placeholder = `Chào ${user.name.split(' ').pop()}! (Đã đăng nhập)`;
        
        // Tạo nút chuyển đến calculator
        const quickAccessDiv = document.createElement('div');
        quickAccessDiv.className = 'quick-access';
        quickAccessDiv.innerHTML = `
            <p>Bạn đã đăng nhập với MSSV: <strong>${user.mssv}</strong></p>
            <button id="goToCalculator" class="calculator-btn">
                <i class="fas fa-calculator"></i> Đến máy tính ngay
            </button>
        `;
        
        // Thêm vào form
        loginForm.appendChild(quickAccessDiv);
        
        // Sự kiện cho nút đến calculator
        document.getElementById('goToCalculator').addEventListener('click', () => {
            window.location.href = 'calculator.html';
        });
        
        // Sự kiện cho nút đăng xuất
        document.getElementById('logout').addEventListener('click', () => {
            localStorage.removeItem('currentUser');
            location.reload();
        });
    }
}

// Sự kiện khi trang được tải
document.addEventListener('DOMContentLoaded', function() {
    // Tải danh sách users
    loadUsers();
    
    // Kiểm tra trạng thái đăng nhập
    checkLoginStatus();
    
    // Focus vào input MSSV
    mssvInput.focus();
    
    // Xử lý submit form
    loginForm.addEventListener('submit', handleLogin);
    
    // Thêm sự kiện cho phím Enter
    mssvInput.addEventListener('keydown', function(e) {
        if (e.key === 'Enter' && (!loginBtn || !loginBtn.disabled)) {
            loginForm.dispatchEvent(new Event('submit'));
        }
    });
    
    // Kiểm tra nếu đang ở trang calculator thì không hiển thị nút đăng nhập
    if (window.location.pathname.includes('calculator.html')) {
        console.log('Đang ở trang calculator');
    }
});