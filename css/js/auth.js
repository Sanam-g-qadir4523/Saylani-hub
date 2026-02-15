// Authentication Module
document.addEventListener('DOMContentLoaded', function() {
    // Check if user is logged in
    auth.onAuthStateChanged((user) => {
        if (user) {
            // User is logged in
            if (window.location.pathname.includes('index.html') || window.location.pathname === '/') {
                window.location.href = 'dashboard.html';
            }
            updateUserInfo(user);
        } else {
            // User is logged out
            if (!window.location.pathname.includes('index.html') && window.location.pathname !== '/') {
                window.location.href = 'index.html';
            }
        }
    });

    // Login Form
    const loginForm = document.getElementById('loginForm');
    if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const email = document.getElementById('email').value;
            const password = document.getElementById('password').value;
            const role = document.querySelector('input[name="role"]:checked').value;

            try {
                showLoading();
                const userCredential = await auth.signInWithEmailAndPassword(email, password);
                
                // Check if user has the correct role
                const userDoc = await db.collection('users').doc(userCredential.user.uid).get();
                
                if (!userDoc.exists) {
                    // Create user document if it doesn't exist
                    await db.collection('users').doc(userCredential.user.uid).set({
                        email: email,
                        role: role,
                        name: email.split('@')[0],
                        createdAt: firebase.firestore.FieldValue.serverTimestamp()
                    });
                } else if (userDoc.data().role !== role && role === 'admin') {
                    // If trying to login as admin but not admin
                    await auth.signOut();
                    showToast('You are not authorized as admin', 'error');
                    return;
                }
                
                showToast('Login successful!', 'success');
                window.location.href = 'dashboard.html';
            } catch (error) {
                showToast(error.message, 'error');
            } finally {
                hideLoading();
            }
        });
    }

    // Signup Form
    const signupForm = document.getElementById('signupForm');
    if (signupForm) {
        signupForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const name = document.getElementById('signupName').value;
            const email = document.getElementById('signupEmail').value;
            const password = document.getElementById('signupPassword').value;
            const confirmPassword = document.getElementById('signupConfirmPassword').value;

            if (password !== confirmPassword) {
                showToast('Passwords do not match', 'error');
                return;
            }

            try {
                showLoading();
                const userCredential = await auth.createUserWithEmailAndPassword(email, password);
                
                // Create user profile
                await db.collection('users').doc(userCredential.user.uid).set({
                    name: name,
                    email: email,
                    role: 'student',
                    createdAt: firebase.firestore.FieldValue.serverTimestamp()
                });

                showToast('Account created successfully!', 'success');
                toggleForms();
            } catch (error) {
                showToast(error.message, 'error');
            } finally {
                hideLoading();
            }
        });
    }

    // Logout
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', async () => {
            try {
                await auth.signOut();
                window.location.href = 'index.html';
            } catch (error) {
                showToast(error.message, 'error');
            }
        });
    }

    // Toggle between login and signup forms
    const showSignup = document.getElementById('showSignup');
    const showLogin = document.getElementById('showLogin');
    
    if (showSignup) {
        showSignup.addEventListener('click', (e) => {
            e.preventDefault();
            toggleForms();
        });
    }
    
    if (showLogin) {
        showLogin.addEventListener('click', (e) => {
            e.preventDefault();
            toggleForms();
        });
    }
});

// Helper Functions
function toggleForms() {
    const loginForm = document.getElementById('loginForm');
    const signupForm = document.getElementById('signupForm');
    
    if (loginForm.style.display === 'none') {
        loginForm.style.display = 'block';
        signupForm.style.display = 'none';
    } else {
        loginForm.style.display = 'none';
        signupForm.style.display = 'block';
    }
}

function updateUserInfo(user) {
    // Update user name in navbar
    const userNameSpan = document.getElementById('userName');
    if (userNameSpan && user) {
        db.collection('users').doc(user.uid).get()
            .then((doc) => {
                if (doc.exists) {
                    userNameSpan.textContent = doc.data().name || user.email;
                } else {
                    userNameSpan.textContent = user.email;
                }
            })
            .catch(() => {
                userNameSpan.textContent = user.email;
            });
    }
}

function showToast(message, type = 'info') {
    const toast = new bootstrap.Toast(document.getElementById('liveToast'));
    const toastMessage = document.getElementById('toastMessage');
    const toastHeader = document.querySelector('.toast-header i');
    
    toastMessage.textContent = message;
    
    if (type === 'success') {
        toastHeader.style.color = '#66b032';
    } else if (type === 'error') {
        toastHeader.style.color = '#dc3545';
    }
    
    toast.show();
}

function showLoading() {
    // Add loading spinner logic
    const buttons = document.querySelectorAll('button[type="submit"]');
    buttons.forEach(button => {
        button.disabled = true;
        button.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Loading...';
    });
}

function hideLoading() {
    const buttons = document.querySelectorAll('button[type="submit"]');
    buttons.forEach(button => {
        button.disabled = false;
        button.innerHTML = button.classList.contains('btn-saylani-green') ? 
            '<i class="fas fa-paper-plane me-2"></i>Submit' : 
            '<i class="fas fa-sign-in-alt me-2"></i>Log In';
    });
}