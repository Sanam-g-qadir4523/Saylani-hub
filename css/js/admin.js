// Admin Module
document.addEventListener('DOMContentLoaded', function() {
    checkAdminAccess();
    loadAdminStats();
    loadComplaintsManagement();
    loadLostFoundManagement();
    loadVolunteersManagement();
    loadUsersManagement();
    
    // Setup real-time listeners
    setupAdminListeners();
});

// Check if user is admin
async function checkAdminAccess() {
    const user = auth.currentUser;
    if (!user) {
        window.location.href = 'index.html';
        return;
    }

    const userDoc = await db.collection('users').doc(user.uid).get();
    if (!userDoc.exists || userDoc.data().role !== 'admin') {
        showToast('Access denied. Admin only.', 'error');
        setTimeout(() => {
            window.location.href = 'dashboard.html';
        }, 2000);
    }
}

// Load admin statistics
async function loadAdminStats() {
    try {
        // Total users
        const usersSnapshot = await db.collection('users').get();
        document.getElementById('totalUsers').textContent = usersSnapshot.size;

        // Active users (logged in within last 24 hours - simplified)
        const activeUsers = usersSnapshot.size; // Placeholder
        document.getElementById('activeUsers').textContent = activeUsers;

        // Open complaints
        const complaintsSnapshot = await db.collection('complaints')
            .where('status', 'in', ['pending', 'in-progress'])
            .get();
        document.getElementById('openComplaints').textContent = complaintsSnapshot.size;

        // Lost items pending
        const lostSnapshot = await db.collection('lost_found_items')
            .where('status', '==', 'pending')
            .get();
        document.getElementById('lostItemsPending').textContent = lostSnapshot.size;

    } catch (error) {
        console.error('Error loading stats:', error);
    }
}

// Load complaints management
async function loadComplaintsManagement() {
    const tbody = document.getElementById('adminComplaintsBody');
    if (!tbody) return;

    try {
        const snapshot = await db.collection('complaints')
            .orderBy('createdAt', 'desc')
            .limit(50)
            .get();

        if (snapshot.empty) {
            tbody.innerHTML = '<tr><td colspan="6" class="text-center py-4">No complaints found</td></tr>';
            return;
        }

        let html = '';
        for (const doc of snapshot.docs) {
            const complaint = doc.data();
            
            // Get user info
            const userDoc = await db.collection('users').doc(complaint.userId).get();
            const userName = userDoc.exists ? userDoc.data().name || 'Unknown' : 'Unknown';

            html += `
                <tr>
                    <td><strong>#${doc.id.slice(-4)}</strong></td>
                    <td>${userName}</td>
                    <td>${complaint.category}</td>
                    <td>${complaint.location}</td>
                    <td>
                        <select class="form-select form-select-sm" onchange="updateComplaintStatus('${doc.id}', this.value)">
                            <option value="pending" ${complaint.status === 'pending' ? 'selected' : ''}>Pending</option>
                            <option value="in-progress" ${complaint.status === 'in-progress' ? 'selected' : ''}>In Progress</option>
                            <option value="resolved" ${complaint.status === 'resolved' ? 'selected' : ''}>Resolved</option>
                        </select>
                    </td>
                    <td>
                        <button class="btn btn-sm btn-outline-saylani" onclick="viewComplaintDetails('${doc.id}')">
                            <i class="fas fa-eye"></i>
                        </button>
                        <button class="btn btn-sm btn-outline-danger" onclick="deleteComplaint('${doc.id}')">
                            <i class="fas fa-trash"></i>
                        </button>
                    </td>
                </tr>
            `;
        }

        tbody.innerHTML = html;

    } catch (error) {
        console.error('Error loading complaints:', error);
        tbody.innerHTML = '<tr><td colspan="6" class="text-center py-4 text-danger">Error loading complaints</td></tr>';
    }
}

// Update complaint status
window.updateComplaintStatus = async function(complaintId, newStatus) {
    try {
        await db.collection('complaints').doc(complaintId).update({
            status: newStatus,
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        });

        // Create notification for user
        const complaint = await db.collection('complaints').doc(complaintId).get();
        const complaintData = complaint.data();

        await db.collection('notifications').add({
            userId: complaintData.userId,
            title: 'Complaint Status Updated',
            message: `Your complaint (${complaintData.category}) is now ${newStatus}`,
            type: 'complaint',
            relatedItemId: complaintId,
            read: false,
            createdAt: firebase.firestore.FieldValue.serverTimestamp()
        });

        showToast('Status updated successfully', 'success');
        
    } catch (error) {
        showToast(error.message, 'error');
    }
};

// Load lost & found management
async function loadLostFoundManagement() {
    const tbody = document.getElementById('adminLostFoundBody');
    if (!tbody) return;

    try {
        const snapshot = await db.collection('lost_found_items')
            .orderBy('createdAt', 'desc')
            .limit(50)
            .get();

        if (snapshot.empty) {
            tbody.innerHTML = '<tr><td colspan="6" class="text-center py-4">No items found</td></tr>';
            return;
        }

        let html = '';
        for (const doc of snapshot.docs) {
            const item = doc.data();
            
            // Get user info
            const userDoc = await db.collection('users').doc(item.userId).get();
            const userName = userDoc.exists ? userDoc.data().name || 'Unknown' : 'Unknown';

            html += `
                <tr>
                    <td><strong>#${doc.id.slice(-4)}</strong></td>
                    <td>${item.itemName}</td>
                    <td>${userName}</td>
                    <td>${item.category}</td>
                    <td>
                        <select class="form-select form-select-sm" onchange="updateItemStatus('${doc.id}', this.value)">
                            <option value="pending" ${item.status === 'pending' ? 'selected' : ''}>Pending</option>
                            <option value="found" ${item.status === 'found' ? 'selected' : ''}>Found</option>
                            <option value="claimed" ${item.status === 'claimed' ? 'selected' : ''}>Claimed</option>
                        </select>
                    </td>
                    <td>
                        <button class="btn btn-sm btn-outline-saylani" onclick="viewItemDetails('${doc.id}')">
                            <i class="fas fa-eye"></i>
                        </button>
                        <button class="btn btn-sm btn-outline-danger" onclick="deleteItem('${doc.id}')">
                            <i class="fas fa-trash"></i>
                        </button>
                    </td>
                </tr>
            `;
        }

        tbody.innerHTML = html;

    } catch (error) {
        console.error('Error loading items:', error);
        tbody.innerHTML = '<tr><td colspan="6" class="text-center py-4 text-danger">Error loading items</td></tr>';
    }
}

// Update item status
window.updateItemStatus = async function(itemId, newStatus) {
    try {
        await db.collection('lost_found_items').doc(itemId).update({
            status: newStatus,
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        });

        // Create notification for user
        const item = await db.collection('lost_found_items').doc(itemId).get();
        const itemData = item.data();

        await db.collection('notifications').add({
            userId: itemData.userId,
            title: 'Item Status Updated',
            message: `Your item (${itemData.itemName}) status is now ${newStatus}`,
            type: 'lost_found',
            relatedItemId: itemId,
            read: false,
            createdAt: firebase.firestore.FieldValue.serverTimestamp()
        });

        showToast('Status updated successfully', 'success');
        
    } catch (error) {
        showToast(error.message, 'error');
    }
};

// Load volunteers management
async function loadVolunteersManagement() {
    const tbody = document.getElementById('adminVolunteersBody');
    if (!tbody) return;

    try {
        const snapshot = await db.collection('volunteers')
            .orderBy('registeredAt', 'desc')
            .limit(50)
            .get();

        if (snapshot.empty) {
            tbody.innerHTML = '<tr><td colspan="5" class="text-center py-4">No volunteers found</td></tr>';
            return;
        }

        let html = '';
        snapshot.forEach(doc => {
            const vol = doc.data();

            html += `
                <tr>
                    <td><strong>${vol.name}</strong></td>
                    <td>${vol.event}</td>
                    <td>${vol.availability}</td>
                    <td>
                        <select class="form-select form-select-sm" onchange="updateVolunteerStatus('${doc.id}', this.value)">
                            <option value="active" ${vol.status === 'active' ? 'selected' : ''}>Active</option>
                            <option value="completed" ${vol.status === 'completed' ? 'selected' : ''}>Completed</option>
                            <option value="cancelled" ${vol.status === 'cancelled' ? 'selected' : ''}>Cancelled</option>
                        </select>
                    </td>
                    <td>
                        <input type="number" class="form-control form-control-sm" style="width: 80px;" 
                               value="${vol.hours || 0}" onchange="updateVolunteerHours('${doc.id}', this.value)">
                    </td>
                </tr>
            `;
        });

        tbody.innerHTML = html;

    } catch (error) {
        console.error('Error loading volunteers:', error);
        tbody.innerHTML = '<tr><td colspan="5" class="text-center py-4 text-danger">Error loading volunteers</td></tr>';
    }
}

// Update volunteer status
window.updateVolunteerStatus = async function(volunteerId, newStatus) {
    try {
        await db.collection('volunteers').doc(volunteerId).update({
            status: newStatus
        });
        showToast('Volunteer status updated', 'success');
    } catch (error) {
        showToast(error.message, 'error');
    }
};

// Update volunteer hours
window.updateVolunteerHours = async function(volunteerId, hours) {
    try {
        await db.collection('volunteers').doc(volunteerId).update({
            hours: parseInt(hours) || 0
        });
        showToast('Hours updated', 'success');
    } catch (error) {
        showToast(error.message, 'error');
    }
};

// Load users management
async function loadUsersManagement() {
    const tbody = document.getElementById('adminUsersBody');
    if (!tbody) return;

    try {
        const snapshot = await db.collection('users')
            .orderBy('createdAt', 'desc')
            .limit(50)
            .get();

        if (snapshot.empty) {
            tbody.innerHTML = '<tr><td colspan="5" class="text-center py-4">No users found</td></tr>';
            return;
        }

        let html = '';
        snapshot.forEach(doc => {
            const user = doc.data();
            const date = user.createdAt ? new Date(user.createdAt.toDate()).toLocaleDateString() : 'Unknown';

            html += `
                <tr>
                    <td><strong>${user.name || 'N/A'}</strong></td>
                    <td>${user.email}</td>
                    <td>
                        <select class="form-select form-select-sm" onchange="updateUserRole('${doc.id}', this.value)">
                            <option value="student" ${user.role === 'student' ? 'selected' : ''}>Student</option>
                            <option value="admin" ${user.role === 'admin' ? 'selected' : ''}>Admin</option>
                        </select>
                    </td>
                    <td>${date}</td>
                    <td>
                        <button class="btn btn-sm btn-outline-danger" onclick="deleteUser('${doc.id}')">
                            <i class="fas fa-trash"></i>
                        </button>
                    </td>
                </tr>
            `;
        });

        tbody.innerHTML = html;

    } catch (error) {
        console.error('Error loading users:', error);
        tbody.innerHTML = '<tr><td colspan="5" class="text-center py-4 text-danger">Error loading users</td></tr>';
    }
}

// Update user role
window.updateUserRole = async function(userId, newRole) {
    try {
        await db.collection('users').doc(userId).update({
            role: newRole
        });
        showToast('User role updated', 'success');
    } catch (error) {
        showToast(error.message, 'error');
    }
};

// Delete user
window.deleteUser = async function(userId) {
    if (confirm('Are you sure you want to delete this user? This action cannot be undone.')) {
        try {
            await db.collection('users').doc(userId).delete();
            showToast('User deleted', 'success');
            loadUsersManagement();
        } catch (error) {
            showToast(error.message, 'error');
        }
    }
};

// Setup admin listeners for real-time updates
function setupAdminListeners() {
    // Listen for new complaints
    db.collection('complaints').where('status', '==', 'pending')
        .onSnapshot((snapshot) => {
            snapshot.docChanges().forEach((change) => {
                if (change.type === 'added') {
                    showToast('New complaint received!', 'info');
                    loadAdminStats();
                }
            });
        });

    // Listen for new lost items
    db.collection('lost_found_items').where('status', '==', 'pending')
        .onSnapshot((snapshot) => {
            snapshot.docChanges().forEach((change) => {
                if (change.type === 'added') {
                    showToast('New lost item reported!', 'info');
                    loadAdminStats();
                }
            });
        });

    // Listen for new volunteers
    db.collection('volunteers').where('status', '==', 'active')
        .onSnapshot((snapshot) => {
            snapshot.docChanges().forEach((change) => {
                if (change.type === 'added') {
                    showToast('New volunteer registered!', 'info');
                }
            });
        });
}