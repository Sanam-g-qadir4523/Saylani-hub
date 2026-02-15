// Notifications Module
document.addEventListener('DOMContentLoaded', function() {
    loadNotifications();
    setupNotificationListener();
});

// Load notifications
async function loadNotifications() {
    const user = auth.currentUser;
    if (!user) return;

    const notificationsList = document.getElementById('notificationsList');
    if (!notificationsList) return;

    try {
        const snapshot = await db.collection('notifications')
            .where('userId', '==', user.uid)
            .orderBy('createdAt', 'desc')
            .limit(10)
            .get();

        if (snapshot.empty) {
            notificationsList.innerHTML = '<p class="text-muted text-center py-4">No notifications yet</p>';
            return;
        }

        let html = '';
        snapshot.forEach(doc => {
            const notif = doc.data();
            const time = notif.createdAt ? formatTimeAgo(notif.createdAt.toDate()) : 'Just now';
            
            html += `
                <div class="notification-item ${!notif.read ? 'unread' : ''}" onclick="markNotificationRead('${doc.id}')">
                    <div class="d-flex align-items-start">
                        <div class="notification-icon me-3 ${getNotificationIconClass(notif.type)}">
                            <i class="fas ${getNotificationIcon(notif.type)}"></i>
                        </div>
                        <div class="flex-grow-1">
                            <div class="d-flex justify-content-between">
                                <h6 class="mb-1">${notif.title}</h6>
                                <small class="text-muted">${time}</small>
                            </div>
                            <p class="mb-0 small">${notif.message}</p>
                        </div>
                    </div>
                </div>
            `;
        });

        notificationsList.innerHTML = html;
        
        // Update notification count
        const unreadCount = snapshot.docs.filter(doc => !doc.data().read).length;
        document.getElementById('notificationCount').textContent = unreadCount;

    } catch (error) {
        console.error('Error loading notifications:', error);
        notificationsList.innerHTML = '<p class="text-danger text-center py-4">Error loading notifications</p>';
    }
}

// Setup real-time notification listener
function setupNotificationListener() {
    const user = auth.currentUser;
    if (!user) return;

    db.collection('notifications')
        .where('userId', '==', user.uid)
        .where('read', '==', false)
        .onSnapshot((snapshot) => {
            snapshot.docChanges().forEach((change) => {
                if (change.type === 'added') {
                    // Show toast for new notification
                    const notif = change.doc.data();
                    showToast(notif.message, 'info');
                    
                    // Play sound (optional)
                    playNotificationSound();
                    
                    // Reload notifications list
                    loadNotifications();
                }
            });
        });
}

// Mark notification as read
window.markNotificationRead = async function(notificationId) {
    try {
        await db.collection('notifications').doc(notificationId).update({
            read: true
        });
        loadNotifications();
    } catch (error) {
        console.error('Error marking notification as read:', error);
    }
};

// Mark all notifications as read
window.markAllRead = async function() {
    const user = auth.currentUser;
    if (!user) return;

    try {
        const snapshot = await db.collection('notifications')
            .where('userId', '==', user.uid)
            .where('read', '==', false)
            .get();

        const batch = db.batch();
        snapshot.forEach(doc => {
            batch.update(doc.ref, { read: true });
        });
        
        await batch.commit();
        showToast('All notifications marked as read', 'success');
        loadNotifications();
        
    } catch (error) {
        showToast(error.message, 'error');
    }
};

// Helper functions
function formatTimeAgo(date) {
    const seconds = Math.floor((new Date() - date) / 1000);
    
    let interval = seconds / 31536000;
    if (interval > 1) return Math.floor(interval) + 'y ago';
    
    interval = seconds / 2592000;
    if (interval > 1) return Math.floor(interval) + 'mo ago';
    
    interval = seconds / 86400;
    if (interval > 1) return Math.floor(interval) + 'd ago';
    
    interval = seconds / 3600;
    if (interval > 1) return Math.floor(interval) + 'h ago';
    
    interval = seconds / 60;
    if (interval > 1) return Math.floor(interval) + 'm ago';
    
    return 'just now';
}

function getNotificationIcon(type) {
    switch(type) {
        case 'match': return 'fa-search';
        case 'complaint': return 'fa-exclamation-circle';
        case 'lost_found': return 'fa-box';
        case 'volunteer': return 'fa-hands-helping';
        default: return 'fa-bell';
    }
}

function getNotificationIconClass(type) {
    switch(type) {
        case 'match': return 'bg-warning';
        case 'complaint': return 'bg-danger';
        case 'lost_found': return 'bg-info';
        case 'volunteer': return 'bg-success';
        default: return 'bg-primary';
    }
}

function playNotificationSound() {
    // Optional: Add sound for notifications
    // const audio = new Audio('path/to/sound.mp3');
    // audio.play().catch(e => console.log('Audio play failed:', e));
}