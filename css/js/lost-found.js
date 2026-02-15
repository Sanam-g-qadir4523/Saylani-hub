// Lost & Found Module
document.addEventListener('DOMContentLoaded', function() {
    loadUserItems();
    loadCategories();
    setupRealtimeListener();
    
    // Submit lost item form
    const lostItemForm = document.getElementById('lostItemForm');
    if (lostItemForm) {
        lostItemForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const user = auth.currentUser;
            if (!user) {
                window.location.href = 'index.html';
                return;
            }

            try {
                showLoading();
                
                // Get form data
                const itemData = {
                    userId: user.uid,
                    itemName: document.getElementById('itemName').value,
                    category: document.getElementById('itemCategory').value,
                    meturx: document.getElementById('itemMeturx').value || '',
                    description: document.getElementById('itemDescription').value,
                    location: document.getElementById('itemLocation').value,
                    urgency: document.getElementById('itemUrgency').value,
                    status: 'pending',
                    createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                    type: 'lost'
                };

                // Handle image upload if any
                const imageFile = document.getElementById('itemImage').files[0];
                if (imageFile) {
                    const storageRef = storage.ref(`lost-items/${user.uid}/${Date.now()}_${imageFile.name}`);
                    const snapshot = await storageRef.put(imageFile);
                    itemData.imageUrl = await snapshot.ref.getDownloadURL();
                }

                // Save to Firestore
                await db.collection('lost_found_items').add(itemData);
                
                // Create notification for potential matches
                await checkForMatches(itemData);
                
                lostItemForm.reset();
                showToast('Item reported successfully!', 'success');
                
            } catch (error) {
                showToast(error.message, 'error');
            } finally {
                hideLoading();
            }
        });
    }

    // Filter and search
    const statusFilter = document.getElementById('statusFilter');
    const categoryFilter = document.getElementById('categoryFilter');
    const searchInput = document.getElementById('searchItems');
    
    if (statusFilter) {
        statusFilter.addEventListener('change', loadUserItems);
    }
    if (categoryFilter) {
        categoryFilter.addEventListener('change', loadUserItems);
    }
    if (searchInput) {
        searchInput.addEventListener('input', debounce(loadUserItems, 500));
    }
});

// Load user's lost items
async function loadUserItems() {
    const user = auth.currentUser;
    if (!user) return;

    const tbody = document.getElementById('lostItemsBody');
    if (!tbody) return;

    try {
        let query = db.collection('lost_found_items')
            .where('userId', '==', user.uid)
            .orderBy('createdAt', 'desc');

        // Apply filters
        const statusFilter = document.getElementById('statusFilter')?.value;
        if (statusFilter && statusFilter !== 'all') {
            query = query.where('status', '==', statusFilter);
        }

        const snapshot = await query.get();
        
        if (snapshot.empty) {
            tbody.innerHTML = '<tr><td colspan="6" class="text-center py-4">No items found</td></tr>';
            return;
        }

        let html = '';
        snapshot.forEach(doc => {
            const item = doc.data();
            const date = item.createdAt ? new Date(item.createdAt.toDate()).toLocaleDateString() : 'Just now';
            
            html += `
                <tr>
                    <td>
                        <div class="d-flex align-items-center">
                            ${item.imageUrl ? 
                                `<img src="${item.imageUrl}" alt="item" style="width: 40px; height: 40px; object-fit: cover; border-radius: 8px; margin-right: 10px;">` : 
                                `<div class="bg-light rounded-3 p-2 me-2"><i class="fas fa-image text-muted"></i></div>`
                            }
                            <div>
                                <strong>${item.itemName}</strong>
                                <br>
                                <small class="text-muted">${item.category}</small>
                            </div>
                        </div>
                    </td>
                    <td>${item.location}</td>
                    <td>
                        <span class="badge ${getStatusBadgeClass(item.status)}">${item.status}</span>
                    </td>
                    <td>${date}</td>
                    <td>
                        <button class="btn btn-sm btn-outline-saylani" onclick="viewItemDetails('${doc.id}')">
                            <i class="fas fa-eye"></i>
                        </button>
                        ${item.status === 'pending' ? 
                            `<button class="btn btn-sm btn-outline-danger" onclick="deleteItem('${doc.id}')">
                                <i class="fas fa-trash"></i>
                            </button>` : ''
                        }
                    </td>
                </tr>
            `;
        });
        
        tbody.innerHTML = html;
        
        // Update dashboard count
        document.getElementById('myLostCount').textContent = snapshot.size;
        
    } catch (error) {
        console.error('Error loading items:', error);
        tbody.innerHTML = '<tr><td colspan="6" class="text-center py-4 text-danger">Error loading items</td></tr>';
    }
}

// Check for matching found items
async function checkForMatches(lostItem) {
    const snapshot = await db.collection('lost_found_items')
        .where('type', '==', 'found')
        .where('status', '==', 'pending')
        .get();

    snapshot.forEach(doc => {
        const foundItem = doc.data();
        
        // Simple keyword matching
        if (foundItem.category === lostItem.category || 
            foundItem.itemName.toLowerCase().includes(lostItem.itemName.toLowerCase()) ||
            (foundItem.meturx && lostItem.meturx && foundItem.meturx === lostItem.meturx)) {
            
            // Create notification
            db.collection('notifications').add({
                userId: lostItem.userId,
                title: 'Potential Match Found!',
                message: `Found item matching your lost ${lostItem.itemName}`,
                type: 'match',
                relatedItemId: doc.id,
                read: false,
                createdAt: firebase.firestore.FieldValue.serverTimestamp()
            });
        }
    });
}

// Load categories for filter
async function loadCategories() {
    const snapshot = await db.collection('lost_found_items').get();
    const categories = new Set();
    
    snapshot.forEach(doc => {
        categories.add(doc.data().category);
    });
    
    const categoryFilter = document.getElementById('categoryFilter');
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

// Setup real-time listener for notifications
function setupRealtimeListener() {
    const user = auth.currentUser;
    if (!user) return;

    db.collection('notifications')
        .where('userId', '==', user.uid)
        .where('read', '==', false)
        .onSnapshot((snapshot) => {
            snapshot.docChanges().forEach((change) => {
                if (change.type === 'added') {
                    const notification = change.doc.data();
                    showToast(notification.message, 'info');
                    
                    // Update matching items display
                    loadMatchingItems();
                }
            });
            
            // Update notification count
            document.getElementById('notificationCount').textContent = snapshot.size;
        });
}

// Load matching items
async function loadMatchingItems() {
    const user = auth.currentUser;
    if (!user) return;

    const matchingDiv = document.getElementById('matchingItems');
    if (!matchingDiv) return;

    const snapshot = await db.collection('notifications')
        .where('userId', '==', user.uid)
        .where('type', '==', 'match')
        .where('read', '==', false)
        .limit(5)
        .get();

    if (snapshot.empty) {
        matchingDiv.innerHTML = '<p class="text-muted text-center py-3">No matches found yet</p>';
        return;
    }

    let html = '';
    snapshot.forEach(doc => {
        const notif = doc.data();
        html += `
            <div class="notification-item unread p-3 mb-2 rounded-3">
                <div class="d-flex justify-content-between">
                    <div>
                        <strong>${notif.title}</strong>
                        <p class="mb-0 small">${notif.message}</p>
                    </div>
                    <button class="btn btn-sm btn-saylani-green" onclick="markAsRead('${doc.id}')">
                        <i class="fas fa-check"></i>
                    </button>
                </div>
            </div>
        `;
    });

    matchingDiv.innerHTML = html;
}

// Helper functions
function getStatusBadgeClass(status) {
    switch(status) {
        case 'pending': return 'bg-warning text-dark';
        case 'found': return 'bg-info text-white';
        case 'claimed': return 'bg-success text-white';
        default: return 'bg-secondary text-white';
    }
}

function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

async function deleteItem(itemId) {
    if (confirm('Are you sure you want to delete this item?')) {
        try {
            await db.collection('lost_found_items').doc(itemId).delete();
            showToast('Item deleted successfully', 'success');
            loadUserItems();
        } catch (error) {
            showToast(error.message, 'error');
        }
    }
}

async function markAsRead(notificationId) {
    await db.collection('notifications').doc(notificationId).update({
        read: true
    });
    loadMatchingItems();
}