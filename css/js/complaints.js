// Complaints Module
document.addEventListener('DOMContentLoaded', function() {
    loadUserComplaints();
    loadComplaintCategories();
    
    // Submit complaint form
    const complaintForm = document.getElementById('complaintForm');
    if (complaintForm) {
        complaintForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const user = auth.currentUser;
            if (!user) {
                window.location.href = 'index.html';
                return;
            }

            try {
                showLoading();
                
                const complaintData = {
                    userId: user.uid,
                    category: document.getElementById('complaintCategory').value,
                    location: document.getElementById('complaintLocation').value,
                    description: document.getElementById('complaintDescription').value,
                    priority: document.getElementById('complaintPriority').value,
                    status: 'pending',
                    createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                    updatedAt: firebase.firestore.FieldValue.serverTimestamp()
                };

                await db.collection('complaints').add(complaintData);
                
                complaintForm.reset();
                showToast('Complaint submitted successfully!', 'success');
                
            } catch (error) {
                showToast(error.message, 'error');
            } finally {
                hideLoading();
            }
        });
    }

    // Filters
    const statusFilter = document.getElementById('complaintStatusFilter');
    const categoryFilter = document.getElementById('complaintCategoryFilter');
    const searchInput = document.getElementById('searchComplaints');
    
    if (statusFilter) {
        statusFilter.addEventListener('change', loadUserComplaints);
    }
    if (categoryFilter) {
        categoryFilter.addEventListener('change', loadUserComplaints);
    }
    if (searchInput) {
        searchInput.addEventListener('input', debounce(loadUserComplaints, 500));
    }
});

// Load user's complaints
async function loadUserComplaints() {
    const user = auth.currentUser;
    if (!user) return;

    const tbody = document.getElementById('complaintsBody');
    if (!tbody) return;

    try {
        let query = db.collection('complaints')
            .where('userId', '==', user.uid)
            .orderBy('createdAt', 'desc');

        // Apply filters
        const statusFilter = document.getElementById('complaintStatusFilter')?.value;
        if (statusFilter && statusFilter !== 'all') {
            query = query.where('status', '==', statusFilter);
        }

        const snapshot = await query.get();
        
        if (snapshot.empty) {
            tbody.innerHTML = '<tr><td colspan="6" class="text-center py-4">No complaints found</td></tr>';
            updateComplaintCounts(0, 0);
            return;
        }

        let pending = 0;
        let resolved = 0;
        let html = '';

        snapshot.forEach(doc => {
            const complaint = doc.data();
            const date = complaint.createdAt ? new Date(complaint.createdAt.toDate()).toLocaleDateString() : 'Just now';
            
            if (complaint.status === 'pending' || complaint.status === 'in-progress') {
                pending++;
            } else if (complaint.status === 'resolved') {
                resolved++;
            }

            html += `
                <tr>
                    <td><strong>#${doc.id.slice(-4)}</strong></td>
                    <td>${complaint.category}</td>
                    <td>${complaint.location}</td>
                    <td>
                        <span class="badge ${getComplaintStatusBadge(complaint.status)}">${complaint.status}</span>
                    </td>
                    <td>${date}</td>
                    <td>
                        <button class="btn btn-sm btn-outline-saylani" onclick="viewComplaintDetails('${doc.id}')">
                            <i class="fas fa-eye"></i>
                        </button>
                        ${complaint.status === 'pending' ? 
                            `<button class="btn btn-sm btn-outline-danger" onclick="deleteComplaint('${doc.id}')">
                                <i class="fas fa-trash"></i>
                            </button>` : ''
                        }
                    </td>
                </tr>
            `;
        });

        tbody.innerHTML = html;
        updateComplaintCounts(pending, resolved);
        
        // Update dashboard count
        document.getElementById('myComplaintCount').textContent = snapshot.size;
        
    } catch (error) {
        console.error('Error loading complaints:', error);
        tbody.innerHTML = '<tr><td colspan="6" class="text-center py-4 text-danger">Error loading complaints</td></tr>';
    }
}

// Load complaint categories for filter
async function loadComplaintCategories() {
    const snapshot = await db.collection('complaints').get();
    const categories = new Set();
    
    snapshot.forEach(doc => {
        categories.add(doc.data().category);
    });
    
    const categoryFilter = document.getElementById('complaintCategoryFilter');
    if (categoryFilter) {
        categories.forEach(category => {
            if (category) {
                const option = document.createElement('option');
                option.value = category;
                option.textContent = category;
                categoryFilter.appendChild(option);
            }
        });
    }
}

// Update complaint counts
function updateComplaintCounts(pending, resolved) {
    const pendingSpan = document.getElementById('pendingCount');
    const resolvedSpan = document.getElementById('resolvedCount');
    
    if (pendingSpan) pendingSpan.textContent = `Pending: ${pending}`;
    if (resolvedSpan) resolvedSpan.textContent = `Resolved: ${resolved}`;
}

// Helper function for status badge
function getComplaintStatusBadge(status) {
    switch(status) {
        case 'pending': return 'bg-warning text-dark';
        case 'in-progress': return 'bg-info text-white';
        case 'resolved': return 'bg-success text-white';
        default: return 'bg-secondary text-white';
    }
}

// Delete complaint
async function deleteComplaint(complaintId) {
    if (confirm('Are you sure you want to delete this complaint?')) {
        try {
            await db.collection('complaints').doc(complaintId).delete();
            showToast('Complaint deleted successfully', 'success');
            loadUserComplaints();
        } catch (error) {
            showToast(error.message, 'error');
        }
    }
}