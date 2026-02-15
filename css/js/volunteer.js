// Volunteer Module
document.addEventListener('DOMContentLoaded', function() {
    // Set user email in form
    const user = auth.currentUser;
    if (user) {
        const emailField = document.getElementById('volunteerEmail');
        if (emailField) {
            emailField.value = user.email;
        }
    }

    loadUserVolunteering();
    
    // Volunteer registration form
    const volunteerForm = document.getElementById('volunteerForm');
    if (volunteerForm) {
        volunteerForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const user = auth.currentUser;
            if (!user) {
                window.location.href = 'index.html';
                return;
            }

            try {
                showLoading();
                
                const availability = `${document.getElementById('availabilityDay').value} ${document.getElementById('startTime').value}-${document.getElementById('endTime').value}`;
                
                const volunteerData = {
                    userId: user.uid,
                    name: document.getElementById('volunteerName').value,
                    email: document.getElementById('volunteerEmail').value,
                    phone: document.getElementById('volunteerPhone').value,
                    event: document.getElementById('volunteerEvent').value,
                    availability: availability,
                    skills: document.getElementById('volunteerSkills').value || '',
                    status: 'active',
                    hours: 0,
                    registeredAt: firebase.firestore.FieldValue.serverTimestamp()
                };

                await db.collection('volunteers').add(volunteerData);
                
                volunteerForm.reset();
                if (emailField) emailField.value = user.email;
                
                showToast('Successfully registered as volunteer!', 'success');
                loadUserVolunteering();
                
            } catch (error) {
                showToast(error.message, 'error');
            } finally {
                hideLoading();
            }
        });
    }
});

// Load user's volunteer registrations
async function loadUserVolunteering() {
    const user = auth.currentUser;
    if (!user) return;

    const tbody = document.getElementById('myVolunteerBody');
    if (!tbody) return;

    try {
        const snapshot = await db.collection('volunteers')
            .where('userId', '==', user.uid)
            .orderBy('registeredAt', 'desc')
            .get();

        if (snapshot.empty) {
            tbody.innerHTML = '<tr><td colspan="5" class="text-center py-4">No volunteer registrations yet</td></tr>';
            return;
        }

        let totalHours = 0;
        let html = '';

        snapshot.forEach(doc => {
            const vol = doc.data();
            const date = vol.registeredAt ? new Date(vol.registeredAt.toDate()).toLocaleDateString() : 'Just now';
            
            totalHours += vol.hours || 0;

            html += `
                <tr>
                    <td><strong>${vol.event}</strong></td>
                    <td>${date}</td>
                    <td>
                        <span class="badge ${vol.status === 'active' ? 'bg-success' : 'bg-secondary'}">${vol.status}</span>
                    </td>
                    <td>${vol.hours || 0} hrs</td>
                    <td>
                        ${vol.status === 'active' ? 
                            `<button class="btn btn-sm btn-outline-danger" onclick="cancelVolunteer('${doc.id}')">
                                <i class="fas fa-times"></i>
                            </button>` : ''
                        }
                    </td>
                </tr>
            `;
        });

        tbody.innerHTML = html;
        
        // Update total volunteer hours
        document.getElementById('volunteerHours').textContent = totalHours;
        
    } catch (error) {
        console.error('Error loading volunteering:', error);
        tbody.innerHTML = '<tr><td colspan="5" class="text-center py-4 text-danger">Error loading registrations</td></tr>';
    }
}

// Quick register for events
window.quickRegister = async function(eventName) {
    const user = auth.currentUser;
    if (!user) {
        window.location.href = 'index.html';
        return;
    }

    try {
        // Get user data
        const userDoc = await db.collection('users').doc(user.uid).get();
        const userData = userDoc.exists ? userDoc.data() : { name: user.email.split('@')[0] };

        const volunteerData = {
            userId: user.uid,
            name: userData.name || user.email,
            email: user.email,
            phone: '',
            event: eventName,
            availability: 'Flexible',
            skills: '',
            status: 'active',
            hours: 0,
            registeredAt: firebase.firestore.FieldValue.serverTimestamp()
        };

        await db.collection('volunteers').add(volunteerData);
        showToast(`Registered for ${eventName}!`, 'success');
        loadUserVolunteering();
        
    } catch (error) {
        showToast(error.message, 'error');
    }
};

// Cancel volunteer registration
window.cancelVolunteer = async function(volunteerId) {
    if (confirm('Are you sure you want to cancel this volunteer registration?')) {
        try {
            await db.collection('volunteers').doc(volunteerId).delete();
            showToast('Registration cancelled', 'success');
            loadUserVolunteering();
        } catch (error) {
            showToast(error.message, 'error');
        }
    }
};