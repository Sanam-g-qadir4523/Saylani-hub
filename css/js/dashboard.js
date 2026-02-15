// Dashboard Module
document.addEventListener('DOMContentLoaded', function() {
    loadRecentLostItems();
    loadRecentComplaints();
});

// Load recent lost items for dashboard
async function loadRecentLostItems() {
    const user = auth.currentUser;
    if (!user) return;

    const tbody = document.querySelector('#recentLostTable tbody');
    if (!tbody) return;

    try {
        const snapshot = await db.collection('lost_found_items')
            .where('userId', '==', user.uid)
            .orderBy('createdAt', 'desc')
            .limit(5)
            .get();

        if (snapshot.empty) {
            tbody.innerHTML = '<tr><td colspan="4" class="text-center py-4">No lost items reported</td></tr>';
            return;
        }

        let html = '';
        snapshot.forEach(doc => {
            const item = doc.data();
            const date = item.createdAt ? new Date(item.createdAt.toDate()).toLocaleDateString() : 'Just now';

            html += `
                <tr>
                    <td>${item.itemName}</td>
                    <td>${item.location}</td>
                    <td><span class="badge ${getStatusBadgeClass(item.status)}">${item.status}</span></td>
                    <td>${date}</td>
                </tr>
            `;
        });

        tbody.innerHTML = html;

    } catch (error) {
        console.error('Error loading recent items:', error);
        tbody.innerHTML = '<tr><td colspan="4" class="text-center py-4 text-danger">Error loading items</td></tr>';
    }
}

// Load recent complaints for dashboard
async function loadRecentComplaints() {
    const user = auth.currentUser;
    if (!user) return;

    const tbody = document.querySelector('#recentComplaintsTable tbody');
    if (!tbody) return;

    try {
        const snapshot = await db.collection('complaints')
            .where('userId', '==', user.uid)
            .orderBy('createdAt', 'desc')
            .limit(5)
            .get();

        if (snapshot.empty) {
            tbody.innerHTML = '<tr><td colspan="4" class="text-center py-4">No complaints submitted</td></tr>';
            return;
        }

        let html = '';
        snapshot.forEach(doc => {
            const complaint = doc.data();
            const date = complaint.createdAt ? new Date(complaint.createdAt.toDate()).toLocaleDateString() : 'Just now';

            html += `
                <tr>
                    <td><strong>#${doc.id.slice(-4)}</strong></td>
                    <td>${complaint.category}</td>
                    <td>${complaint.location}</td>
                    <td><span class="badge ${getComplaintStatusBadge(complaint.status)}">${complaint.status}</span></td>
                </tr>
            `;
        });

        tbody.innerHTML = html;

    } catch (error) {
        console.error('Error loading recent complaints:', error);
        tbody.innerHTML = '<tr><td colspan="4" class="text-center py-4 text-danger">Error loading complaints</td></tr>';
    }
}